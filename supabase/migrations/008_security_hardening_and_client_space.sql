-- ============================================================================
-- Migration 008 : sécurité (isolation chef/chantier, anti-escalade) + parcours
--                 patron / chef de chantier (onboarding, invitations,
--                 affectation, rapports).
-- Additive : ne supprime aucune table ni donnée. Testée sur PostgreSQL 16.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Création d'entreprise atomique (corrige l'onboarding bloqué par la RLS)
-- ----------------------------------------------------------------------------
create or replace function public.create_organization(
  p_name text,
  p_legal_name text default null,
  p_country text default 'CM',
  p_currency text default 'XAF',
  p_timezone text default 'Africa/Douala',
  p_phone text default null,
  p_email text default null,
  p_address text default null,
  p_city text default null,
  p_registration_number text default null,
  p_tax_id text default null
) returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
  v_count int;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if length(trim(coalesce(p_name, ''))) < 2 or length(p_name) > 120 then
    raise exception 'invalid_name' using errcode = '22023';
  end if;

  select count(*) into v_count
  from public.organization_members
  where user_id = v_uid and role = 'patron' and deleted_at is null;
  if v_count >= 3 then
    raise exception 'too_many_organizations' using errcode = '54000';
  end if;

  insert into public.profiles (id, email)
  select u.id, u.email from auth.users u where u.id = v_uid
  on conflict (id) do nothing;

  insert into public.organizations
    (name, slug, legal_name, registration_number, tax_id, address, city,
     country, phone, email, currency, timezone, created_by)
  values
    (trim(p_name),
     lower(regexp_replace(trim(p_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' ||
       substr(encode(gen_random_bytes(4), 'hex'), 1, 6),
     nullif(trim(p_legal_name), ''), nullif(trim(p_registration_number), ''),
     nullif(trim(p_tax_id), ''), nullif(trim(p_address), ''),
     nullif(trim(p_city), ''), coalesce(p_country, 'CM'), nullif(trim(p_phone), ''),
     nullif(trim(p_email), ''), coalesce(p_currency, 'XAF'),
     coalesce(p_timezone, 'Africa/Douala'), v_uid)
  returning id into v_org;

  insert into public.organization_members
    (organization_id, user_id, role, status, joined_at)
  values (v_org, v_uid, 'patron', 'active', now());

  -- Catégories de budget par défaut (la liste n'est plus vide à la première dépense)
  insert into public.budget_categories (organization_id, name, display_order, created_by)
  values
    (v_org, 'Matériaux', 1, v_uid),
    (v_org, 'Main-d''œuvre', 2, v_uid),
    (v_org, 'Transport', 3, v_uid),
    (v_org, 'Location d''engins', 4, v_uid),
    (v_org, 'Sous-traitance', 5, v_uid),
    (v_org, 'Frais généraux', 6, v_uid);

  return v_org;
end;
$$;

-- L'entreprise ne peut plus être créée que par la fonction ci-dessus
drop policy if exists "organizations_insert_authenticated" on public.organizations;
-- Un membre n'entre dans une entreprise que via create_organization / accept_invitation
drop policy if exists "org_members_insert_admin" on public.organization_members;

-- ----------------------------------------------------------------------------
-- 2. Immutabilité du tenant : une ligne ne peut jamais changer d'entreprise
-- ----------------------------------------------------------------------------
create or replace function public.prevent_org_change()
returns trigger language plpgsql as $$
begin
  if new.organization_id is distinct from old.organization_id then
    raise exception 'organization_id is immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'organization_id'
      and c.table_name <> 'organizations'
      and exists (select 1 from information_schema.tables x
                  where x.table_schema='public' and x.table_name=c.table_name
                    and x.table_type='BASE TABLE')
  loop
    execute format('drop trigger if exists trg_%I_org_immutable on public.%I', t, t);
    execute format(
      'create trigger trg_%I_org_immutable before update on public.%I
         for each row execute function public.prevent_org_change()', t, t);
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3. Anti-escalade de privilèges sur les membres
-- ----------------------------------------------------------------------------
-- NB : SECURITY INVOKER (défaut) volontaire : current_user = rôle de l'appelant ;
-- dans une fonction SECURITY DEFINER (RPC) il vaut le propriétaire → pas de blocage interne.
create or replace function public.guard_member_changes()
returns trigger language plpgsql set search_path = public as $$
declare
  v_caller_role text;
  v_org uuid := coalesce(old.organization_id, new.organization_id);
begin
  -- appels internes (fonctions SECURITY DEFINER) : pas de contrôle
  if current_user not in ('authenticated', 'anon') then
    return coalesce(new, old);
  end if;

  v_caller_role := public.current_org_role(v_org);

  if tg_op = 'UPDATE' then
    if new.user_id <> old.user_id then
      raise exception 'user_id is immutable' using errcode = '42501';
    end if;
    if old.user_id = auth.uid() and
       (new.role is distinct from old.role or new.status is distinct from old.status) then
      raise exception 'cannot change your own role or status' using errcode = '42501';
    end if;
  end if;

  if v_caller_role is distinct from 'patron' then
    -- un admin ne touche ni aux patrons/admins, ni ne crée de patron/admin
    if (tg_op in ('UPDATE', 'DELETE') and old.role::text in ('patron', 'admin'))
       or (tg_op = 'UPDATE' and new.role::text in ('patron', 'admin')) then
      raise exception 'only a patron can manage patron/admin members' using errcode = '42501';
    end if;
  end if;

  -- on ne retire jamais le dernier patron actif
  if old.role = 'patron' and old.status = 'active'
     and (tg_op = 'DELETE' or new.role <> 'patron' or new.status <> 'active') then
    if (select count(*) from public.organization_members m
        where m.organization_id = old.organization_id and m.role = 'patron'
          and m.status = 'active' and m.deleted_at is null and m.id <> old.id) = 0 then
      raise exception 'cannot remove the last active patron' using errcode = '42501';
    end if;
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_guard_member_changes on public.organization_members;
create trigger trg_guard_member_changes
  before update or delete on public.organization_members
  for each row execute function public.guard_member_changes();

-- ----------------------------------------------------------------------------
-- 4. Chantiers : création réservée au patron/admin, colonnes sensibles protégées
-- ----------------------------------------------------------------------------
drop policy if exists "projects_insert_manager" on public.projects;
create policy "projects_insert_patron" on public.projects for insert
  with check (public.has_org_role(organization_id, array['patron','admin']));

create or replace function public.guard_project_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if pg_trigger_depth() > 1 or current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  -- le responsable doit être membre actif de l'entreprise
  if new.conducteur_id is not null and (tg_op = 'INSERT'
       or new.conducteur_id is distinct from old.conducteur_id) then
    if not exists (select 1 from public.organization_members m
                   where m.organization_id = new.organization_id
                     and m.user_id = new.conducteur_id and m.status = 'active'
                     and m.deleted_at is null) then
      raise exception 'conducteur must be an active member of the organization'
        using errcode = '23514';
    end if;
  end if;

  if tg_op = 'UPDATE'
     and not public.has_org_role(old.organization_id, array['patron', 'admin']) then
    if new.budget_total is distinct from old.budget_total
       or new.conducteur_id is distinct from old.conducteur_id
       or new.code is distinct from old.code
       or new.created_by is distinct from old.created_by
       or new.status::text = 'archived' then
      raise exception 'only patron/admin can change budget, assignment, code or archive'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_project_write on public.projects;
create trigger trg_guard_project_write
  before insert or update on public.projects
  for each row execute function public.guard_project_write();

-- project_members : le user doit appartenir à l'entreprise du chantier
create or replace function public.guard_project_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.projects p
                 where p.id = new.project_id and p.organization_id = new.organization_id) then
    raise exception 'project does not belong to organization' using errcode = '23514';
  end if;
  if not exists (select 1 from public.organization_members m
                 where m.organization_id = new.organization_id and m.user_id = new.user_id
                   and m.status = 'active' and m.deleted_at is null) then
    raise exception 'user is not an active member of the organization' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_project_member on public.project_members;
create trigger trg_guard_project_member
  before insert or update on public.project_members
  for each row execute function public.guard_project_member();

-- ----------------------------------------------------------------------------
-- 5. Isolation par chantier : ouvriers, présences, salaires, tâches, stock
-- ----------------------------------------------------------------------------
create or replace function public.can_access_worker(p_worker_id uuid)
returns boolean language plpgsql security definer stable set search_path = public as $$
declare v_org uuid; v_created_by uuid; v_role text;
begin
  select organization_id, created_by into v_org, v_created_by
  from public.workers where id = p_worker_id and deleted_at is null;
  if v_org is null or not public.is_org_member(v_org) then return false; end if;
  v_role := public.current_org_role(v_org);
  if v_role in ('patron', 'admin', 'comptable') then return true; end if;
  if v_role = 'conducteur' then
    if v_created_by = auth.uid() then return true; end if;
    return exists (
      select 1 from public.worker_assignments wa
      where wa.worker_id = p_worker_id and wa.deleted_at is null
        and public.can_access_project(wa.project_id));
  end if;
  return false;
end;
$$;

-- workers
drop policy if exists "workers_select" on public.workers;
drop policy if exists "workers_manage" on public.workers;
create policy "workers_select" on public.workers for select
  using (public.can_access_worker(id));
create policy "workers_insert" on public.workers for insert
  with check (public.has_org_role(organization_id, array['patron','admin','comptable','conducteur'])
              and created_by = auth.uid());
create policy "workers_update" on public.workers for update
  using (public.can_access_worker(id)
         and public.has_org_role(organization_id, array['patron','admin','comptable','conducteur']))
  with check (public.has_org_role(organization_id, array['patron','admin','comptable','conducteur']));
create policy "workers_delete" on public.workers for delete
  using (public.has_org_role(organization_id, array['patron','admin']));

create or replace function public.guard_worker_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'UPDATE'
     and not public.has_org_role(old.organization_id, array['patron','admin','comptable'])
     and (new.daily_rate is distinct from old.daily_rate
          or new.payment_mode is distinct from old.payment_mode
          or new.bank_info is distinct from old.bank_info) then
    raise exception 'only patron/admin/comptable can change pay conditions' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_worker_write on public.workers;
create trigger trg_guard_worker_write before update on public.workers
  for each row execute function public.guard_worker_write();

-- worker_assignments
drop policy if exists "worker_assign_select" on public.worker_assignments;
drop policy if exists "worker_assign_manage" on public.worker_assignments;
create policy "worker_assign_select" on public.worker_assignments for select
  using (public.is_org_member(organization_id)
         and (public.has_org_role(organization_id, array['patron','admin','comptable'])
              or public.can_access_project(project_id)));
create policy "worker_assign_manage" on public.worker_assignments for all
  using (public.has_org_role(organization_id, array['patron','admin','conducteur'])
         and public.can_access_project(project_id))
  with check (public.has_org_role(organization_id, array['patron','admin','conducteur'])
              and public.can_access_project(project_id)
              and public.can_access_worker(worker_id));

-- attendance_records
drop policy if exists "attendance_select" on public.attendance_records;
drop policy if exists "attendance_insert" on public.attendance_records;
drop policy if exists "attendance_update" on public.attendance_records;
create policy "attendance_select" on public.attendance_records for select
  using (public.is_org_member(organization_id)
         and (public.has_org_role(organization_id, array['patron','admin','comptable'])
              or public.can_access_project(project_id)));
create policy "attendance_insert" on public.attendance_records for insert
  with check (public.has_org_role(organization_id, array['patron','admin','conducteur'])
              and public.can_access_project(project_id)
              and public.can_access_worker(worker_id)
              and author_id = auth.uid());
create policy "attendance_update" on public.attendance_records for update
  using (public.has_org_role(organization_id, array['patron','admin','conducteur'])
         and public.can_access_project(project_id))
  with check (public.has_org_role(organization_id, array['patron','admin','conducteur'])
              and public.can_access_project(project_id));

-- worker_payments : le chef saisit des brouillons sur SON chantier, le patron valide
drop policy if exists "worker_pay_select" on public.worker_payments;
drop policy if exists "worker_pay_insert" on public.worker_payments;
drop policy if exists "worker_pay_update" on public.worker_payments;
create policy "worker_pay_select" on public.worker_payments for select
  using (public.is_org_member(organization_id)
         and (public.has_org_role(organization_id, array['patron','admin','comptable'])
              or (project_id is not null and public.can_access_project(project_id))));
create policy "worker_pay_insert" on public.worker_payments for insert
  with check (
    author_id = auth.uid()
    and public.can_access_worker(worker_id)
    and (public.has_org_role(organization_id, array['patron','admin','comptable'])
         or (public.has_org_role(organization_id, array['conducteur'])
             and project_id is not null
             and public.can_access_project(project_id)
             and status = 'brouillon')));
create policy "worker_pay_update" on public.worker_payments for update
  using (public.has_org_role(organization_id, array['patron','admin','comptable'])
         or (author_id = auth.uid() and status = 'brouillon'
             and project_id is not null and public.can_access_project(project_id)))
  with check (public.has_org_role(organization_id, array['patron','admin','comptable'])
              or (author_id = auth.uid() and status in ('brouillon', 'soumis')));

-- task_updates
drop policy if exists "task_updates_select" on public.task_updates;
drop policy if exists "task_updates_insert" on public.task_updates;
create policy "task_updates_select" on public.task_updates for select
  using (exists (select 1 from public.tasks t where t.id = task_id));
create policy "task_updates_insert" on public.task_updates for insert
  with check (author_id = auth.uid()
              and exists (select 1 from public.tasks t
                          where t.id = task_id and t.organization_id = task_updates.organization_id));

-- stock_movements : pas d'auto-validation, pas de transfert vers un chantier non autorisé
drop policy if exists "stock_mv_insert" on public.stock_movements;
drop policy if exists "stock_mv_update" on public.stock_movements;
create policy "stock_mv_insert" on public.stock_movements for insert
  with check (
    public.has_org_role(organization_id, array['patron','admin','magasinier','conducteur'])
    and public.can_access_project(project_id)
    and (from_project_id is null or public.can_access_project(from_project_id))
    and (to_project_id is null or public.can_access_project(to_project_id))
    and author_id = auth.uid()
    and (status = 'pending' or public.has_org_role(organization_id, array['patron','admin','magasinier'])));
create policy "stock_mv_update" on public.stock_movements for update
  using (public.is_org_member(organization_id) and public.can_access_project(project_id)
         and (public.has_org_role(organization_id, array['patron','admin','magasinier'])
              or (author_id = auth.uid() and status = 'pending')))
  with check (public.is_org_member(organization_id) and public.can_access_project(project_id)
              and (status = 'pending'
                   or public.has_org_role(organization_id, array['patron','admin','magasinier'])));

-- materials : le chef peut ajouter un matériau (catalogue), pas modifier/supprimer
drop policy if exists "materials_chef_insert" on public.materials;
create policy "materials_chef_insert" on public.materials for insert
  with check (public.has_org_role(organization_id, array['conducteur']) and created_by = auth.uid());

-- files / pièces jointes : on ne peut pas usurper l'auteur ni cibler un autre chantier
drop policy if exists "files_insert" on public.files;
create policy "files_insert" on public.files for insert
  with check (public.is_org_member(organization_id)
              and uploaded_by = auth.uid()
              and (project_id is null or public.can_access_project(project_id)));
drop policy if exists "tx_att_select" on public.transaction_attachments;
drop policy if exists "tx_att_insert" on public.transaction_attachments;
create policy "tx_att_select" on public.transaction_attachments for select
  using (exists (select 1 from public.financial_transactions ft where ft.id = transaction_id));
create policy "tx_att_insert" on public.transaction_attachments for insert
  with check (uploaded_by = auth.uid()
              and exists (select 1 from public.financial_transactions ft
                          where ft.id = transaction_id
                            and ft.organization_id = transaction_attachments.organization_id));

-- ----------------------------------------------------------------------------
-- 6. Journal d'audit infalsifiable + notifications non usurpables
-- ----------------------------------------------------------------------------
drop policy if exists "audit_logs_insert_service" on public.audit_logs;   -- les triggers (definer) suffisent

drop policy if exists "notifications_insert_org" on public.notifications;
create policy "notifications_insert_org" on public.notifications for insert
  with check (public.is_org_member(organization_id)
              and exists (select 1 from public.organization_members m
                          where m.organization_id = notifications.organization_id
                            and m.user_id = notifications.user_id
                            and m.status = 'active' and m.deleted_at is null));

-- ----------------------------------------------------------------------------
-- 7. Invitations : jeton haché, rôle contrôlé, acceptation par e-mail vérifié
-- ----------------------------------------------------------------------------
drop policy if exists "invitations_manage_admin" on public.invitations;   -- plus d'écriture directe
create unique index if not exists invitations_token_hash_key on public.invitations (token_hash);

create or replace function public.create_invitation(p_org uuid, p_email text, p_role text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_token text;
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not public.has_org_role(p_org, array['patron', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'conducteur', 'comptable', 'magasinier') then
    raise exception 'invalid_role' using errcode = '22023';
  end if;
  if p_role = 'admin' and not public.has_org_role(p_org, array['patron']) then
    raise exception 'only a patron can invite an admin' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;

  update public.invitations set status = 'revoked', updated_at = now()
  where organization_id = p_org and lower(email) = v_email and status = 'pending';

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.invitations (organization_id, email, role, token_hash, expires_at, invited_by)
  values (p_org, v_email, p_role::public.org_role,
          encode(digest(v_token, 'sha256'), 'hex'), now() + interval '7 days', auth.uid());
  return v_token;   -- affiché une seule fois ; seul le hash est stocké
end;
$$;

create or replace function public.revoke_invitation(p_invitation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.invitations where id = p_invitation;
  if v_org is null or not public.has_org_role(v_org, array['patron', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.invitations set status = 'revoked', updated_at = now()
  where id = p_invitation and status = 'pending';
end;
$$;

create or replace function public.get_invitation_info(p_token text)
returns table (organization_name text, role text, email text)
language sql security definer stable set search_path = public, extensions as $$
  select o.name, i.role::text, i.email
  from public.invitations i join public.organizations o on o.id = i.organization_id
  where i.token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and i.status = 'pending' and i.expires_at > now() and auth.uid() is not null;
$$;

create or replace function public.accept_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  v_inv public.invitations%rowtype;
  v_email text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_inv from public.invitations
  where token_hash = encode(digest(p_token, 'sha256'), 'hex') and status = 'pending'
  for update;
  if not found or v_inv.expires_at < now() then
    raise exception 'invalid_or_expired_invitation' using errcode = '22023';
  end if;

  select lower(email) into v_email from auth.users where id = auth.uid();
  if v_inv.email is not null and lower(v_inv.email) is distinct from v_email then
    raise exception 'email_mismatch' using errcode = '42501';
  end if;

  insert into public.profiles (id, email) values (auth.uid(), v_email) on conflict (id) do nothing;
  insert into public.organization_members
    (organization_id, user_id, role, status, invited_by, joined_at)
  values (v_inv.organization_id, auth.uid(), v_inv.role, 'active', v_inv.invited_by, now())
  on conflict (organization_id, user_id) do update
    set role = excluded.role, status = 'active', deleted_at = null,
        joined_at = coalesce(public.organization_members.joined_at, now());

  update public.invitations
  set status = 'accepted', accepted_by = auth.uid(), accepted_at = now(), updated_at = now()
  where id = v_inv.id;
  return v_inv.organization_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. Affectation d'un chef de chantier (tracée, un responsable principal)
-- ----------------------------------------------------------------------------
create or replace function public.assign_project_chef(p_project uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_org uuid; v_old uuid; v_name text;
begin
  select organization_id, conducteur_id, name into v_org, v_old, v_name
  from public.projects where id = p_project and deleted_at is null;
  if v_org is null then raise exception 'project_not_found' using errcode = '22023'; end if;
  if not public.has_org_role(v_org, array['patron', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organization_members m
                 where m.organization_id = v_org and m.user_id = p_user
                   and m.status = 'active' and m.deleted_at is null
                   and m.role = 'conducteur') then
    raise exception 'user must be an active conducteur of this organization' using errcode = '23514';
  end if;

  if v_old is not null and v_old <> p_user then
    update public.project_members set status = 'removed', updated_at = now()
    where project_id = p_project and user_id = v_old;
  end if;

  update public.projects set conducteur_id = p_user, updated_at = now() where id = p_project;

  insert into public.project_members (project_id, user_id, organization_id, role, status, assigned_by)
  values (p_project, p_user, v_org, 'manager', 'active', auth.uid())
  on conflict (project_id, user_id) do update
    set role = 'manager', status = 'active', deleted_at = null,
        assigned_by = auth.uid(), updated_at = now();

  insert into public.audit_logs (organization_id, user_id, action, entity_type, entity_id, before_data, after_data, reason)
  values (v_org, auth.uid(), 'assign_chef', 'projects', p_project,
          jsonb_build_object('conducteur_id', v_old), jsonb_build_object('conducteur_id', p_user),
          'Affectation du chef de chantier');

  perform public.notify_user(v_org, p_user, 'assignment', 'Nouveau chantier affecté',
                             'Le chantier « ' || v_name || ' » vous a été confié.', '/chef/chantiers');
end;
$$;

-- ----------------------------------------------------------------------------
-- 9. Rapports de chantier (journalier / hebdomadaire / mensuel)
-- ----------------------------------------------------------------------------
create table if not exists public.project_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  report_type text not null check (report_type in ('daily', 'weekly', 'monthly')),
  period_start date not null,
  period_end date not null,
  summary text not null check (length(summary) between 3 and 5000),
  progress_percent int check (progress_percent between 0 and 100),
  workforce_count int check (workforce_count >= 0),
  obstacles text check (length(obstacles) <= 3000),
  weather text,
  status text not null default 'submitted' check (status in ('draft', 'submitted', 'reviewed')),
  author_id uuid not null references public.profiles(id),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  review_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (period_end >= period_start)
);
create index if not exists idx_project_reports_project on public.project_reports (project_id, period_start desc);
create index if not exists idx_project_reports_org on public.project_reports (organization_id, created_at desc);

alter table public.project_reports enable row level security;
create policy "reports_select" on public.project_reports for select
  using (public.is_org_member(organization_id) and public.can_access_project(project_id));
create policy "reports_insert" on public.project_reports for insert
  with check (public.has_org_role(organization_id, array['patron','admin','conducteur'])
              and public.can_access_project(project_id)
              and author_id = auth.uid()
              and status in ('draft', 'submitted'));
create policy "reports_update" on public.project_reports for update
  using (public.has_org_role(organization_id, array['patron','admin'])
         or (author_id = auth.uid() and status in ('draft', 'submitted')
             and public.can_access_project(project_id)))
  with check (public.has_org_role(organization_id, array['patron','admin'])
              or (author_id = auth.uid() and status in ('draft', 'submitted')));

create trigger trg_project_reports_updated_at before update on public.project_reports
  for each row execute function public.set_updated_at();
create trigger trg_project_reports_org_immutable before update on public.project_reports
  for each row execute function public.prevent_org_change();
create trigger trg_audit_project_reports after insert or update or delete on public.project_reports
  for each row execute function public.audit_trigger_func();

-- ----------------------------------------------------------------------------
-- 10. Notifications automatiques vers le patron (rapport soumis, tâche bloquée)
-- ----------------------------------------------------------------------------
create or replace function public.notify_patrons(p_org uuid, p_type text, p_title text, p_content text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select user_id from public.organization_members
           where organization_id = p_org and role in ('patron', 'admin')
             and status = 'active' and deleted_at is null loop
    perform public.notify_user(p_org, r.user_id, p_type, p_title, p_content, p_link);
  end loop;
end;
$$;

create or replace function public.trg_notify_report()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'submitted' and (tg_op = 'INSERT' or old.status is distinct from 'submitted') then
    perform public.notify_patrons(new.organization_id, 'report', 'Nouveau rapport de chantier',
      'Un rapport ' || new.report_type || ' a été transmis.', '/projects/' || new.project_id);
  end if;
  return new;
end;
$$;
create trigger trg_notify_report after insert or update on public.project_reports
  for each row execute function public.trg_notify_report();

create or replace function public.trg_notify_task_blocked()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'blocked' and old.status is distinct from 'blocked' then
    perform public.notify_patrons(new.organization_id, 'task_blocked', 'Tâche bloquée',
      'La tâche « ' || new.title || ' » est bloquée.', '/projects/' || new.project_id);
  end if;
  return new;
end;
$$;
create trigger trg_notify_task_blocked after update on public.tasks
  for each row execute function public.trg_notify_task_blocked();

-- ----------------------------------------------------------------------------
-- 12. Rattrapage : catégories de budget par défaut pour les entreprises existantes
--     qui n'en ont aucune (liste vide dans Paramètres et « Nouvelle dépense »)
-- ----------------------------------------------------------------------------
insert into public.budget_categories (organization_id, name, display_order, created_by)
select o.id, c.name, c.ord, o.created_by
from public.organizations o
cross join (values ('Matériaux', 1), ('Main-d''œuvre', 2), ('Transport', 3),
                   ('Location d''engins', 4), ('Sous-traitance', 5), ('Frais généraux', 6)) as c(name, ord)
where o.deleted_at is null
  and not exists (select 1 from public.budget_categories b where b.organization_id = o.id)
on conflict (organization_id, name) do nothing;

-- ============================================================================
-- PARTIE B — ESPACE CLIENT : étanchéité, publication contrôlée, suggestions
-- (corrige les failles de 006/007 : le rôle `client` héritait des droits
--  « membre » de l'entreprise et voyait donc finances, salaires, stocks…)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 13. Un client n'est JAMAIS un membre interne
-- ----------------------------------------------------------------------------
create or replace function public.is_org_member(p_org_id uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.organization_members om
    where om.organization_id = p_org_id and om.user_id = auth.uid()
      and om.status = 'active' and om.deleted_at is null
      and om.role::text <> 'client');
$$;

create or replace function public.can_access_project(p_project_id uuid)
returns boolean language plpgsql security definer stable set search_path = public as $$
declare v_org uuid; v_role text;
begin
  select organization_id into v_org from public.projects
  where id = p_project_id and deleted_at is null;
  if v_org is null or not public.is_org_member(v_org) then return false; end if;
  v_role := public.current_org_role(v_org);
  if v_role in ('patron', 'admin', 'comptable', 'magasinier') then return true; end if;
  if v_role = 'conducteur' then
    return exists (select 1 from public.project_members pm
                   where pm.project_id = p_project_id and pm.user_id = auth.uid()
                     and pm.status = 'active' and pm.deleted_at is null)
        or exists (select 1 from public.projects p
                   where p.id = p_project_id and p.conducteur_id = auth.uid());
  end if;
  return false;   -- rôle inconnu ou client : refus par défaut
end;
$$;

-- Le client lit sa propre adhésion et le nom de l'entreprise, rien d'autre
drop policy if exists "org_members_select_self" on public.organization_members;
create policy "org_members_select_self" on public.organization_members for select
  using (user_id = auth.uid());
drop policy if exists "organizations_select_client" on public.organizations;
create policy "organizations_select_client" on public.organizations for select
  using (exists (select 1 from public.organization_members m
                 where m.organization_id = organizations.id and m.user_id = auth.uid()
                   and m.status = 'active' and m.role::text = 'client'));

-- Les profils (noms, e-mails, téléphones) des employés ne sont pas visibles par un client
drop policy if exists "profiles_select_own_or_org" on public.profiles;
create policy "profiles_select_own_or_org" on public.profiles for select
  using (id = auth.uid()
         or exists (select 1 from public.organization_members om1
                    join public.organization_members om2 on om2.organization_id = om1.organization_id
                    where om1.user_id = auth.uid() and om1.status = 'active'
                      and om1.role::text <> 'client' and om2.user_id = profiles.id));

-- ----------------------------------------------------------------------------
-- 14. Intégrité des tenants : le project_id doit appartenir à l'organization_id
-- ----------------------------------------------------------------------------
create or replace function public.enforce_project_org()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.project_id is not null and not exists (
       select 1 from public.projects p
       where p.id = new.project_id and p.organization_id = new.organization_id) then
    raise exception 'project does not belong to organization' using errcode = '23514';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'project_id'
      and exists (select 1 from information_schema.columns c2
                  where c2.table_schema = 'public' and c2.table_name = c.table_name
                    and c2.column_name = 'organization_id')
      and exists (select 1 from information_schema.tables x
                  where x.table_schema = 'public' and x.table_name = c.table_name
                    and x.table_type = 'BASE TABLE')
  loop
    execute format('drop trigger if exists trg_%I_project_org on public.%I', t, t);
    execute format('create trigger trg_%I_project_org before insert or update on public.%I
                    for each row execute function public.enforce_project_org()', t, t);
  end loop;
end;
$$;

-- Une tâche ne peut être confiée qu'à un membre interne ayant accès au chantier
create or replace function public.guard_task_assignee()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_role text;
begin
  if new.assignee_id is null then return new; end if;
  select m.role::text into v_role from public.organization_members m
  where m.organization_id = new.organization_id and m.user_id = new.assignee_id
    and m.status = 'active' and m.deleted_at is null;
  if v_role is null or v_role = 'client' then
    raise exception 'assignee must be an internal member of the organization' using errcode = '23514';
  end if;
  if v_role = 'conducteur' and not exists (
       select 1 from public.project_members pm
       where pm.project_id = new.project_id and pm.user_id = new.assignee_id
         and pm.status = 'active' and pm.deleted_at is null)
     and not exists (select 1 from public.projects p
                     where p.id = new.project_id and p.conducteur_id = new.assignee_id) then
    raise exception 'chef is not assigned to this project' using errcode = '23514';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_task_assignee on public.tasks;
create trigger trg_guard_task_assignee before insert or update of assignee_id on public.tasks
  for each row execute function public.guard_task_assignee();

-- ----------------------------------------------------------------------------
-- 15. Publication au client : le patron décide (délégation possible au chef)
-- ----------------------------------------------------------------------------
create or replace function public.can_publish_to_client(p_org uuid, p_project uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select public.has_org_role(p_org, array['patron', 'admin'])
      or (public.has_org_role(p_org, array['conducteur'])
          and public.can_access_project(p_project)
          and coalesce((select (o.settings ->> 'chef_can_publish')::boolean
                        from public.organizations o where o.id = p_org), false));
$$;

create or replace function public.guard_publication()
returns trigger language plpgsql set search_path = public as $$
declare v_vis_new text := to_jsonb(new) ->> 'visibility';
        v_vis_old text := case when tg_op = 'UPDATE' then to_jsonb(old) ->> 'visibility' end;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;  -- RPC interne
  if (new.is_published is true and (tg_op = 'INSERT' or old.is_published is distinct from true))
     or (v_vis_new = 'client' and (tg_op = 'INSERT' or v_vis_old is distinct from 'client')) then
    if not public.can_publish_to_client(new.organization_id, new.project_id) then
      raise exception 'publication to client not allowed' using errcode = '42501';
    end if;
    new.published_at := coalesce(new.published_at, now());
    new.published_by := auth.uid();
  end if;
  if tg_op = 'UPDATE' and old.is_published
     and not public.can_publish_to_client(old.organization_id, old.project_id) then
    raise exception 'published content can only be edited by someone allowed to publish'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['project_updates', 'project_media', 'published_reports'] loop
    execute format('drop trigger if exists trg_%I_guard_pub on public.%I', t, t);
    execute format('create trigger trg_%I_guard_pub before insert or update on public.%I
                    for each row execute function public.guard_publication()', t, t);
  end loop;
end;
$$;

-- Politiques : interne = limité à ses chantiers ; client = lecture du publié uniquement
do $$
declare t text; pfx text;
begin
  for t, pfx in select * from (values
      ('project_updates', 'pu'), ('project_media', 'pm'), ('published_reports', 'pr')) v(t, pfx) loop
    execute format('drop policy if exists %I on public.%I', pfx || '_select_internal', t);
    execute format('drop policy if exists %I on public.%I', pfx || '_write', t);
    execute format('drop policy if exists %I on public.%I', pfx || '_insert', t);
    execute format('drop policy if exists %I on public.%I', pfx || '_update', t);
    execute format('drop policy if exists %I on public.%I', pfx || '_delete', t);
    execute format($p$create policy %I on public.%I for select
      using (public.is_internal_member(organization_id) and public.can_access_project(project_id))$p$,
      pfx || '_select_internal', t);
    execute format($p$create policy %I on public.%I for insert
      with check (public.has_org_role(organization_id, array['patron','admin','conducteur'])
                  and public.can_access_project(project_id))$p$, pfx || '_insert', t);
    execute format($p$create policy %I on public.%I for update
      using (public.has_org_role(organization_id, array['patron','admin','conducteur'])
             and public.can_access_project(project_id))
      with check (public.has_org_role(organization_id, array['patron','admin','conducteur'])
                  and public.can_access_project(project_id))$p$, pfx || '_update', t);
    execute format($p$create policy %I on public.%I for delete
      using (public.has_org_role(organization_id, array['patron','admin']))$p$, pfx || '_delete', t);
  end loop;
end;
$$;

-- Publication / dépublication (corrige aussi published_reports qui n'a pas de colonne visibility)
create or replace function public.set_publication(p_table text, p_id uuid, p_publish boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_proj uuid;
begin
  if p_table not in ('project_updates', 'project_media', 'published_reports') then
    raise exception 'invalid_table' using errcode = '22023';
  end if;
  execute format('select organization_id, project_id from public.%I where id = $1', p_table)
    into v_org, v_proj using p_id;
  if v_org is null then raise exception 'not_found' using errcode = '22023'; end if;
  if not public.can_publish_to_client(v_org, v_proj) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_table = 'published_reports' then
    update public.published_reports
    set is_published = p_publish,
        published_at = case when p_publish then now() else published_at end,
        published_by = auth.uid()
    where id = p_id;
  else
    execute format(
      'update public.%I set is_published = $1,
         visibility = case when $1 then ''client'' else ''internal'' end,
         published_at = case when $1 then now() else published_at end,
         published_by = auth.uid() where id = $2', p_table) using p_publish, p_id;
  end if;
  insert into public.audit_logs (organization_id, user_id, action, entity_type, entity_id, after_data)
  values (v_org, auth.uid(), case when p_publish then 'publish' else 'unpublish' end, p_table, p_id,
          jsonb_build_object('project_id', v_proj));
end;
$$;

-- Notification automatique des clients du chantier à chaque publication
create or replace function public.trg_notify_clients_on_publish()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_published and (tg_op = 'INSERT' or old.is_published is distinct from true) then
    insert into public.client_notifications (organization_id, project_id, recipient_id, type, title, content, link)
    select new.organization_id, new.project_id, pc.user_id, 'publication',
           case tg_table_name when 'project_media' then 'Nouvelles photos du chantier'
                              when 'published_reports' then 'Nouveau rapport publié'
                              else 'Nouvelle mise à jour du chantier' end,
           null, '/client'
    from public.project_clients pc
    where pc.project_id = new.project_id and pc.status = 'active' and pc.user_id is not null;
  end if;
  return new;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['project_updates', 'project_media', 'published_reports'] loop
    execute format('drop trigger if exists trg_%I_notify_clients on public.%I', t, t);
    execute format('create trigger trg_%I_notify_clients after insert or update on public.%I
                    for each row execute function public.trg_notify_clients_on_publish()', t, t);
  end loop;
end;
$$;

-- Rapport interne → rapport publié (le texte client n'inclut jamais les obstacles internes)
create or replace function public.publish_project_report(p_report uuid, p_title text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare r public.project_reports%rowtype; v_id uuid;
begin
  select * into r from public.project_reports where id = p_report and deleted_at is null;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if not public.can_publish_to_client(r.organization_id, r.project_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.published_reports
    (organization_id, project_id, title, content, period_start, period_end,
     is_published, published_at, published_by)
  values (r.organization_id, r.project_id,
          coalesce(nullif(trim(p_title), ''), 'Rapport du ' || to_char(r.period_start, 'DD/MM/YYYY')),
          r.summary || coalesce(E'\n\nAvancement : ' || r.progress_percent || ' %', ''),
          r.period_start, r.period_end, true, now(), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 16. Clients, invitations client, notifications client
-- ----------------------------------------------------------------------------
drop policy if exists pc_select on public.project_clients;
create policy pc_select on public.project_clients for select
  using (user_id = auth.uid()
         or (public.is_internal_member(organization_id) and public.can_access_project(project_id)));
drop policy if exists pc_update on public.project_clients;
create policy pc_update on public.project_clients for update
  using (public.has_org_role(organization_id, array['patron', 'admin']))
  with check (public.has_org_role(organization_id, array['patron', 'admin']));

drop policy if exists pci_write on public.project_client_invitations;   -- écriture uniquement via RPC

drop policy if exists cn_select on public.client_notifications;
drop policy if exists cn_update on public.client_notifications;
drop policy if exists cn_insert on public.client_notifications;
create policy cn_select on public.client_notifications for select
  using (recipient_id = auth.uid()
         or (public.is_internal_member(organization_id) and public.can_access_project(project_id)));
create policy cn_update on public.client_notifications for update
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

create or replace function public.guard_client_notification_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') and
     (to_jsonb(new) - 'is_read') is distinct from (to_jsonb(old) - 'is_read') then
    raise exception 'only is_read can be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_cn_update on public.client_notifications;
create trigger trg_guard_cn_update before update on public.client_notifications
  for each row execute function public.guard_client_notification_update();

-- Invitation client : fonctions dangereuses (user_id/invited_by fournis par l'appelant) retirées
drop function if exists public.create_client_invitation(uuid, uuid, text, uuid, text, timestamptz);
drop function if exists public.accept_client_invitation(text, uuid);

create or replace function public.create_client_invitation(p_project uuid, p_email text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_org uuid; v_token text; v_id uuid;
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select organization_id into v_org from public.projects where id = p_project and deleted_at is null;
  if v_org is null then raise exception 'project_not_found' using errcode = '22023'; end if;
  if not public.has_org_role(v_org, array['patron', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  if exists (select 1 from public.organization_members m
             join auth.users u on u.id = m.user_id
             where m.organization_id = v_org and lower(u.email) = v_email
               and m.role::text <> 'client' and m.status = 'active' and m.deleted_at is null) then
    raise exception 'user_is_internal_member' using errcode = '23514';
  end if;

  update public.project_client_invitations
  set status = 'revoked', revoked_at = now(), updated_at = now()
  where project_id = p_project and lower(email) = v_email and status = 'pending';

  v_token := encode(gen_random_bytes(32), 'hex');
  insert into public.project_client_invitations
    (organization_id, project_id, email, token_hash, status, invited_by, expires_at)
  values (v_org, p_project, v_email, encode(digest(v_token, 'sha256'), 'hex'),
          'pending', auth.uid(), now() + interval '14 days')
  returning id into v_id;

  insert into public.audit_logs (organization_id, user_id, action, entity_type, entity_id, after_data)
  values (v_org, auth.uid(), 'client_invitation_created', 'project_client_invitations', v_id,
          jsonb_build_object('project_id', p_project, 'email', v_email));
  return v_token;
end;
$$;

create or replace function public.revoke_client_invitation(p_invitation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.project_client_invitations where id = p_invitation;
  if v_org is null or not public.has_org_role(v_org, array['patron', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.project_client_invitations
  set status = 'revoked', revoked_at = now(), updated_at = now()
  where id = p_invitation and status = 'pending';
end;
$$;

create or replace function public.accept_client_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  v_uid uuid := auth.uid();
  v_inv public.project_client_invitations%rowtype;
  v_email text; v_link uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select lower(email) into v_email from auth.users where id = v_uid;

  select * into v_inv from public.project_client_invitations
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') for update;
  if not found or v_inv.status <> 'pending' then
    raise exception 'invalid_or_expired_invitation' using errcode = '22023';
  end if;
  if v_inv.expires_at < now() then
    update public.project_client_invitations set status = 'expired', updated_at = now() where id = v_inv.id;
    raise exception 'invalid_or_expired_invitation' using errcode = '22023';
  end if;
  if lower(v_inv.email) is distinct from v_email then
    raise exception 'email_mismatch' using errcode = '42501';
  end if;
  if not exists (select 1 from public.projects p
                 where p.id = v_inv.project_id and p.organization_id = v_inv.organization_id) then
    raise exception 'project_not_found' using errcode = '22023';
  end if;
  -- on ne rétrograde JAMAIS un employé en client
  if exists (select 1 from public.organization_members m
             where m.organization_id = v_inv.organization_id and m.user_id = v_uid
               and m.role::text <> 'client' and m.status = 'active' and m.deleted_at is null) then
    raise exception 'already_internal_member' using errcode = '23514';
  end if;

  insert into public.profiles (id, email) values (v_uid, v_email) on conflict (id) do nothing;
  insert into public.organization_members (organization_id, user_id, role, status, joined_at)
  values (v_inv.organization_id, v_uid, 'client', 'active', now())
  on conflict (organization_id, user_id) do update set status = 'active', deleted_at = null
    where public.organization_members.role::text = 'client';

  insert into public.project_clients
    (organization_id, project_id, user_id, email, status, invited_by, invitation_id)
  values (v_inv.organization_id, v_inv.project_id, v_uid, v_email, 'active', v_inv.invited_by, v_inv.id)
  on conflict (project_id, user_id) do update
    set status = 'active', invitation_id = v_inv.id, updated_at = now()
  returning id into v_link;

  update public.project_client_invitations
  set status = 'accepted', accepted_by = v_uid, accepted_at = now(), updated_at = now()
  where id = v_inv.id;
  insert into public.audit_logs (organization_id, user_id, action, entity_type, entity_id)
  values (v_inv.organization_id, v_uid, 'client_invitation_accepted', 'project_client_invitations', v_inv.id);
  return v_link;
end;
$$;

create or replace function public.get_client_invitation_info(p_token text)
returns table (project_name text, organization_name text, email text)
language sql security definer stable set search_path = public, extensions as $$
  select p.name, o.name, i.email
  from public.project_client_invitations i
  join public.projects p on p.id = i.project_id
  join public.organizations o on o.id = i.organization_id
  where i.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and i.status = 'pending' and i.expires_at > now() and auth.uid() is not null;
$$;

-- ----------------------------------------------------------------------------
-- 17. Suggestions client : écriture uniquement par fonctions, lecture client par vues
-- ----------------------------------------------------------------------------
drop policy if exists cs_insert on public.client_suggestions;
drop policy if exists cs_select on public.client_suggestions;
drop policy if exists cs_update on public.client_suggestions;
create policy cs_select on public.client_suggestions for select
  using (public.is_internal_member(organization_id) and public.can_access_project(project_id));

drop policy if exists cse_select on public.client_suggestion_events;
drop policy if exists cse_insert on public.client_suggestion_events;
create policy cse_select on public.client_suggestion_events for select
  using (public.is_internal_member(organization_id)
         and exists (select 1 from public.client_suggestions s where s.id = suggestion_id));

create or replace function public.submit_client_suggestion(
  p_project uuid, p_type text, p_category text, p_title text, p_content text,
  p_attachment text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid(); v_org uuid; v_chef uuid; v_name text; v_id uuid; v_n int;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select organization_id, conducteur_id, name into v_org, v_chef, v_name
  from public.projects where id = p_project and deleted_at is null;
  if v_org is null or not exists (
       select 1 from public.project_clients pc
       where pc.project_id = p_project and pc.user_id = v_uid
         and pc.status = 'active' and pc.can_send_suggestions) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_type not in ('suggestion', 'observation', 'question', 'avis') then
    raise exception 'invalid_type' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_title, ''))) < 3 or length(p_title) > 200
     or length(coalesce(p_content, '')) > 5000 or length(coalesce(p_category, '')) > 60 then
    raise exception 'invalid_content' using errcode = '22023';
  end if;
  if p_attachment is not null and p_attachment not like
       v_org::text || '/' || p_project::text || '/client-suggestions/' || v_uid::text || '/%' then
    raise exception 'invalid_attachment' using errcode = '22023';
  end if;
  select count(*) into v_n from public.client_suggestions
  where author_id = v_uid and created_at > now() - interval '1 day';
  if v_n >= 20 then raise exception 'rate_limited' using errcode = '54000'; end if;

  insert into public.client_suggestions
    (organization_id, project_id, author_id, type, category, title, content, attachment_path, status)
  values (v_org, p_project, v_uid, p_type, nullif(trim(p_category), ''), trim(p_title),
          nullif(trim(p_content), ''), p_attachment, 'soumise')
  returning id into v_id;

  insert into public.client_suggestion_events (suggestion_id, organization_id, actor_id, action, to_status)
  values (v_id, v_org, v_uid, 'created', 'soumise');

  perform public.notify_patrons(v_org, 'client_suggestion', 'Nouveau retour client',
          'Un client a envoyé : « ' || left(trim(p_title), 80) || ' » (' || v_name || ').',
          '/chef/retours-clients');
  if v_chef is not null then
    perform public.notify_user(v_org, v_chef, 'client_suggestion', 'Nouveau retour client',
            'Un client a envoyé : « ' || left(trim(p_title), 80) || ' ».', '/chef/retours-clients');
  end if;
  return v_id;
end;
$$;

-- Le chef répond ou transmet au patron ; il ne décide jamais
create or replace function public.chef_respond_suggestion(
  p_id uuid, p_internal_note text, p_to_client text, p_forward boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare s public.client_suggestions%rowtype; v_to text;
begin
  select * into s from public.client_suggestions where id = p_id;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if not public.has_org_role(s.organization_id, array['patron', 'admin', 'conducteur'])
     or not public.can_access_project(s.project_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if s.status in ('acceptee', 'refusee', 'cloturee') then
    raise exception 'already_decided' using errcode = '23514';
  end if;
  v_to := case when p_forward then 'transmise_patron' else 'reponse_chef' end;
  update public.client_suggestions
  set response_by_chef = coalesce(nullif(trim(p_internal_note), ''), response_by_chef),
      response_chef_author = auth.uid(), response_chef_at = now(),
      response_to_client = coalesce(nullif(trim(p_to_client), ''), response_to_client),
      status = v_to
  where id = p_id;
  insert into public.client_suggestion_events
    (suggestion_id, organization_id, actor_id, action, from_status, to_status, note, internal_note)
  values (p_id, s.organization_id, auth.uid(),
          case when p_forward then 'transmise_patron' else 'response_chef' end,
          s.status, v_to, nullif(trim(p_to_client), ''), nullif(trim(p_internal_note), ''));
  if p_forward then
    perform public.notify_patrons(s.organization_id, 'client_suggestion', 'Retour client à décider',
            'Le chef vous transmet : « ' || left(s.title, 80) || ' ».', '/projects/' || s.project_id);
  end if;
  if nullif(trim(p_to_client), '') is not null and s.author_id is not null then
    insert into public.client_notifications (organization_id, project_id, recipient_id, type, title, link)
    values (s.organization_id, s.project_id, s.author_id, 'suggestion_reply',
            'Réponse à votre demande', '/client/suggestions');
  end if;
end;
$$;

-- Seul le patron décide (aucune modification automatique du chantier)
create or replace function public.patron_decide_suggestion(
  p_id uuid, p_decision text, p_motif text default null, p_to_client text default null)
returns void language plpgsql security definer set search_path = public as $$
declare s public.client_suggestions%rowtype;
begin
  select * into s from public.client_suggestions where id = p_id;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if not public.has_org_role(s.organization_id, array['patron', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_decision not in ('acceptee', 'refusee', 'etude_complementaire', 'cloturee') then
    raise exception 'invalid_decision' using errcode = '22023';
  end if;
  if p_decision = 'refusee' and length(trim(coalesce(p_motif, ''))) < 5 then
    raise exception 'motif_required' using errcode = '22023';
  end if;
  update public.client_suggestions
  set status = p_decision,
      decision_patron = case when p_decision = 'cloturee' then decision_patron else p_decision end,
      decision_motif = coalesce(nullif(trim(p_motif), ''), decision_motif),
      decision_by = auth.uid(), decision_at = now(),
      response_to_client = coalesce(nullif(trim(p_to_client), ''), response_to_client)
  where id = p_id;
  insert into public.client_suggestion_events
    (suggestion_id, organization_id, actor_id, action, from_status, to_status, note)
  values (p_id, s.organization_id, auth.uid(), 'decision', s.status, p_decision,
          nullif(trim(coalesce(p_to_client, p_motif)), ''));
  if s.author_id is not null then
    insert into public.client_notifications (organization_id, project_id, recipient_id, type, title, link)
    values (s.organization_id, s.project_id, s.author_id, 'suggestion_decision',
            'Décision sur votre demande', '/client/suggestions');
  end if;
  perform public.audit_decision(s.organization_id, p_id, p_decision);
end;
$$;

create or replace function public.audit_decision(p_org uuid, p_id uuid, p_decision text)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_logs (organization_id, user_id, action, entity_type, entity_id, after_data)
  values (p_org, auth.uid(), 'suggestion_decision', 'client_suggestions', p_id,
          jsonb_build_object('decision', p_decision));
$$;

-- Vues « client » : colonnes sûres uniquement (jamais budget, notes internes, avis du chef)
create or replace view public.client_published_projects as
select p.id, p.organization_id, p.name, p.code, p.status, p.description, p.location,
       p.start_date, p.planned_end_date,
       (select u.progress from public.project_updates u
        where u.project_id = p.id and u.is_published and u.visibility = 'client'
          and u.progress is not null
        order by u.published_at desc nulls last, u.created_at desc limit 1) as progress,
       (select o.name from public.organizations o where o.id = p.organization_id) as organization_name
from public.projects p
join public.project_clients pc on pc.project_id = p.id
where pc.user_id = auth.uid() and pc.status = 'active' and p.deleted_at is null;
alter view public.client_published_projects set (security_invoker = false);

create or replace view public.client_my_suggestions as
select s.id, s.project_id, s.type, s.category, s.title, s.content, s.attachment_path,
       s.status, s.decision_patron, s.decision_motif, s.response_to_client,
       s.created_at, s.updated_at
from public.client_suggestions s
where s.author_id = auth.uid();
alter view public.client_my_suggestions set (security_invoker = false);

create or replace view public.client_my_suggestion_events as
select e.suggestion_id, e.action, e.from_status, e.to_status, e.note, e.created_at
from public.client_suggestion_events e
join public.client_suggestions s on s.id = e.suggestion_id
where s.author_id = auth.uid();
alter view public.client_my_suggestion_events set (security_invoker = false);

-- ----------------------------------------------------------------------------
-- 18. Storage : buckets privés, accès par organisation / chantier / publication
--     Convention de chemin : {organization_id}/{project_id}/{type}/{fichier}
-- ----------------------------------------------------------------------------
create or replace function public.storage_object_access(p_name text, p_write boolean)
returns boolean language plpgsql security definer stable set search_path = public as $$
declare v_parts text[] := string_to_array(coalesce(p_name, ''), '/'); v_org uuid; v_proj uuid;
begin
  if coalesce(array_length(v_parts, 1), 0) < 4 then return false; end if;
  if v_parts[1] !~ '^[0-9a-fA-F-]{36}$' or v_parts[2] !~ '^[0-9a-fA-F-]{36}$'
     or p_name like '%..%' then return false; end if;
  v_org := v_parts[1]::uuid; v_proj := v_parts[2]::uuid;
  if not exists (select 1 from public.projects p where p.id = v_proj and p.organization_id = v_org) then
    return false;
  end if;

  if public.is_org_member(v_org) and public.can_access_project(v_proj) then
    if not p_write then return true; end if;
    return public.has_org_role(v_org, array['patron', 'admin', 'conducteur', 'magasinier', 'comptable']);
  end if;

  if p_write then
    -- le client ne peut déposer que dans son propre dossier de pièces jointes
    return v_parts[3] = 'client-suggestions' and v_parts[4] = auth.uid()::text
           and public.is_project_client(v_proj);
  end if;
  return public.is_project_client(v_proj) and (
       exists (select 1 from public.project_media m
               where m.file_path = p_name and m.project_id = v_proj
                 and m.is_published and m.visibility = 'client')
    or exists (select 1 from public.published_reports r
               where r.file_path = p_name and r.project_id = v_proj and r.is_published)
    or exists (select 1 from public.client_suggestions s
               where s.attachment_path = p_name and s.author_id = auth.uid()));
end;
$$;

do $$
begin
  if to_regclass('storage.objects') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('buildtrack-files', 'buildtrack-files', false, 10485760,
            array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4'])
    on conflict (id) do update set public = false, file_size_limit = 10485760,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4'];

    drop policy if exists "bt_files_select" on storage.objects;
    drop policy if exists "bt_files_insert" on storage.objects;
    drop policy if exists "bt_files_delete" on storage.objects;
    create policy "bt_files_select" on storage.objects for select to authenticated
      using (bucket_id = 'buildtrack-files' and public.storage_object_access(name, false));
    create policy "bt_files_insert" on storage.objects for insert to authenticated
      with check (bucket_id = 'buildtrack-files' and public.storage_object_access(name, true));
    create policy "bt_files_delete" on storage.objects for delete to authenticated
      using (bucket_id = 'buildtrack-files' and owner = auth.uid() and public.storage_object_access(name, true));
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- 19. Privilèges finaux (rejoués après toutes les créations d'objets)
-- ----------------------------------------------------------------------------
-- ----------------------------------------------------------------------------
-- 11. Privilèges : rien pour anon, exécution réservée aux utilisateurs connectés
-- ----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke execute on functions from public, anon;

-- vues client : lecture réservée aux utilisateurs connectés
grant select on public.client_published_projects, public.client_my_suggestions,
                public.client_my_suggestion_events to authenticated;
