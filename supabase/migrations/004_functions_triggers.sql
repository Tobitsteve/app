-- ============================================================================
-- BuildTrack - Functions & Triggers
-- Migration 004
-- ============================================================================

-- ============================================================================
-- 1. Auto updated_at already created in 001; nothing here.
-- ============================================================================

-- ============================================================================
-- 2. Audit log trigger for sensitive tables
-- ============================================================================

create or replace function public.audit_trigger_func()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
  v_entity_id uuid;
  v_old jsonb;
  v_new jsonb;
begin
  if TG_OP = 'DELETE' then
    v_entity_id := OLD.id;
    v_old := to_jsonb(OLD);
    if TG_TABLE_NAME = 'organizations' then
      v_org := OLD.id;
    else
      v_org := nullif(v_old->>'organization_id', '')::uuid;
    end if;
  else
    v_entity_id := NEW.id;
    v_new := to_jsonb(NEW);
    if TG_TABLE_NAME = 'organizations' then
      v_org := NEW.id;
    else
      v_org := nullif(v_new->>'organization_id', '')::uuid;
    end if;
  end if;

  insert into public.audit_logs (
    organization_id, user_id, action, entity_type, entity_id, before_data, after_data
  )
  values (
    v_org,
    auth.uid(),
    TG_OP,
    TG_TABLE_NAME,
    v_entity_id,
    case when TG_OP in ('UPDATE','DELETE') then to_jsonb(OLD) else null end,
    case when TG_OP in ('INSERT','UPDATE') then to_jsonb(NEW) else null end
  );

  if TG_OP = 'DELETE' then
    return OLD;
  end if;
  return NEW;
end;
$$;

-- Attach audit triggers to sensitive tables
do $$
declare
  t text;
begin
  foreach t in array array[
    'organizations','organization_members','projects','project_budgets',
    'financial_transactions','worker_payments','stock_movements','workers',
    'tasks','suppliers','materials','budget_categories','files','worker_assignments'
  ] loop
    execute format(
      'create trigger trg_audit_%I after insert or update or delete on public.%I for each row execute function public.audit_trigger_func()',
      t, t
    );
  end loop;
end;
$$;

-- ============================================================================
-- 3. Prevent hard delete of approved financial transactions
-- ============================================================================
create or replace function public.prevent_delete_approved_tx()
returns trigger
language plpgsql
as $$
begin
  if OLD.status in ('approuve','paye') then
    raise exception 'Cannot delete an approved/paid transaction. Use cancellation/reversal instead.';
  end if;
  if OLD.status not in ('brouillon') then
    raise exception 'Only draft transactions can be deleted.';
  end if;
  return OLD;
end;
$$;

create trigger trg_fin_tx_prevent_delete
  before delete on public.financial_transactions
  for each row execute function public.prevent_delete_approved_tx();

create or replace function public.prevent_delete_approved_payment()
returns trigger
language plpgsql
as $$
begin
  if OLD.status in ('approuve','paye') then
    raise exception 'Cannot delete an approved/paid payment. Use cancellation/reversal.';
  end if;
  if OLD.status not in ('brouillon') then
    raise exception 'Only draft payments can be deleted.';
  end if;
  return OLD;
end;
$$;

create trigger trg_worker_pay_prevent_delete
  before delete on public.worker_payments
  for each row execute function public.prevent_delete_approved_payment();

-- ============================================================================
-- 4. Status transition validation
-- ============================================================================

create or replace function public.validate_tx_status_transition()
returns trigger
language plpgsql
as $$
begin
  if OLD.status = NEW.status then
    -- block edits to approved/paid transactions except cancellation
    if OLD.status in ('approuve','paye') then
      raise exception 'Approved or paid transactions cannot be modified. Cancel/reverse instead.';
    end if;
    return NEW;
  end if;

  -- allowed transitions
  if OLD.status = 'brouillon' and NEW.status in ('brouillon','soumis','annule') then
    null;
  elsif OLD.status = 'soumis' and NEW.status in ('approuve','rejete','annule','soumis') then
    null;
  elsif OLD.status = 'rejete' and NEW.status in ('brouillon','annule') then
    null;
  elsif OLD.status = 'approuve' and NEW.status in ('paye','annule') then
    null;
  elsif OLD.status = 'paye' and NEW.status in ('annule') then
    null;
  elsif OLD.status = 'annule' then
    raise exception 'Cancelled transaction cannot change status.';
  else
    raise exception 'Invalid status transition from % to %', OLD.status, NEW.status;
  end if;

  -- set approver/approved_at
  if NEW.status = 'approuve' and OLD.status <> 'approuve' then
    NEW.approver_id := auth.uid();
    NEW.approved_at := now();
  end if;
  if NEW.status = 'paye' and OLD.status <> 'paye' then
    if NEW.approver_id is null then NEW.approver_id := auth.uid(); end if;
  end if;
  if NEW.status = 'annule' and OLD.status <> 'annule' then
    NEW.cancelled_by := auth.uid();
    NEW.cancelled_at := now();
    if NEW.cancellation_reason is null then
      raise exception 'Cancellation requires a reason.';
    end if;
  end if;

  return NEW;
end;
$$;

create trigger trg_fin_tx_status
  before update on public.financial_transactions
  for each row execute function public.validate_tx_status_transition();

create or replace function public.validate_payment_status_transition()
returns trigger
language plpgsql
as $$
begin
  if OLD.status = NEW.status then
    if OLD.status in ('approuve','paye') then
      raise exception 'Approved or paid payments cannot be modified. Cancel/reverse instead.';
    end if;
    return NEW;
  end if;

  if OLD.status = 'brouillon' and NEW.status in ('brouillon','soumis','annule') then
    null;
  elsif OLD.status = 'soumis' and NEW.status in ('approuve','rejete','annule') then
    null;
  elsif OLD.status = 'rejete' and NEW.status in ('brouillon','annule') then
    null;
  elsif OLD.status = 'approuve' and NEW.status in ('paye','annule') then
    null;
  elsif OLD.status = 'paye' and NEW.status in ('annule') then
    null;
  elsif OLD.status = 'annule' then
    raise exception 'Cancelled payment cannot change status.';
  else
    raise exception 'Invalid payment status transition from % to %', OLD.status, NEW.status;
  end if;

  if NEW.status = 'approuve' then
    NEW.approver_id := auth.uid();
    NEW.approved_at := now();
  end if;
  if NEW.status = 'annule' then
    NEW.cancelled_by := auth.uid();
    NEW.cancelled_at := now();
    if NEW.cancellation_reason is null then
      raise exception 'Cancellation requires a reason.';
    end if;
  end if;

  return NEW;
end;
$$;

create trigger trg_worker_pay_status
  before update on public.worker_payments
  for each row execute function public.validate_payment_status_transition();

create or replace function public.validate_budget_status_transition()
returns trigger
language plpgsql
as $$
begin
  if OLD.status = NEW.status then
    if OLD.status = 'approved' then
      raise exception 'Approved budget cannot be modified.';
    end if;
    return NEW;
  end if;

  if OLD.status = 'draft' and NEW.status in ('submitted','approved','rejected') then
    null;
  elsif OLD.status = 'submitted' and NEW.status in ('approved','rejected','draft') then
    null;
  elsif OLD.status = 'rejected' and NEW.status in ('draft') then
    null;
  elsif OLD.status = 'approved' then
    raise exception 'Approved budget cannot change status.';
  else
    raise exception 'Invalid budget status transition from % to %', OLD.status, NEW.status;
  end if;

  if NEW.status = 'approved' then
    NEW.approved_by := auth.uid();
    NEW.approved_at := now();
  end if;

  return NEW;
end;
$$;

create trigger trg_project_budget_status
  before update on public.project_budgets
  for each row execute function public.validate_budget_status_transition();

-- ============================================================================
-- 5. Stock level check (prevent negative stock)
-- ============================================================================

create or replace function public.stock_level(p_project_id uuid, p_material_id uuid)
returns numeric
language sql
security definer
stable
set search_path = public
as $$
  select coalesce(sum(
    case
      when movement_type = 'entree' then quantity
      when movement_type = 'sortie' then -quantity
      when movement_type = 'transfert' then -quantity
      when movement_type = 'ajustement' then quantity
      else 0
    end
  ), 0)
  from public.stock_movements
  where project_id = p_project_id
    and material_id = p_material_id
    and status <> 'rejected'
    and deleted_at is null;
$$;

create or replace function public.check_stock_level()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current numeric;
  v_delta numeric;
  v_new_level numeric;
  v_role text;
  v_org uuid;
begin
  -- only enforce on movements that reduce stock
  if NEW.movement_type not in ('sortie','transfert') and not (NEW.movement_type = 'ajustement' and NEW.quantity < 0) then
    return NEW;
  end if;

  -- compute delta for this movement
  v_delta := case
    when NEW.movement_type = 'sortie' then -NEW.quantity
    when NEW.movement_type = 'transfert' then -NEW.quantity
    when NEW.movement_type = 'ajustement' then NEW.quantity
    else 0
  end;

  -- current stock excluding this row (for update, exclude old)
  select public.stock_level(NEW.project_id, NEW.material_id) into v_current;
  if TG_OP = 'UPDATE' then
    -- remove old contribution
    v_current := v_current - (
      case
        when OLD.movement_type = 'entree' then OLD.quantity
        when OLD.movement_type = 'sortie' then -OLD.quantity
        when OLD.movement_type = 'transfert' then -OLD.quantity
        when OLD.movement_type = 'ajustement' then OLD.quantity
        else 0
      end
    );
  end if;

  v_new_level := v_current + v_delta;

  if v_new_level < 0 then
    -- check role authorization for negative stock
    select organization_id into v_org from public.projects where id = NEW.project_id;
    v_role := public.current_org_role(v_org);
    if v_role not in ('patron','admin') then
      raise exception 'Insufficient stock. Resulting level % would be negative. Only patron/admin can allow negative stock.', v_new_level;
    end if;
  end if;

  return NEW;
end;
$$;

create trigger trg_stock_check
  before insert or update on public.stock_movements
  for each row execute function public.check_stock_level();

-- ============================================================================
-- 6. Budget calculation helpers
-- ============================================================================

create or replace function public.project_budget_total(p_project_id uuid)
returns numeric
language sql
security definer
stable
set search_path = public
as $$
  select coalesce(sum(amount), 0)
  from public.project_budgets
  where project_id = p_project_id
    and status = 'approved'
    and deleted_at is null;
$$;

create or replace function public.project_spent_total(p_project_id uuid)
returns numeric
language sql
security definer
stable
set search_path = public
as $$
  select coalesce(sum(amount), 0)
  from public.financial_transactions
  where project_id = p_project_id
    and type = 'depense'
    and status in ('approuve','paye')
    and deleted_at is null;
$$;

create or replace function public.project_income_total(p_project_id uuid)
returns numeric
language sql
security definer
stable
set search_path = public
as $$
  select coalesce(sum(amount), 0)
  from public.financial_transactions
  where project_id = p_project_id
    and type = 'recette'
    and status in ('approuve','paye')
    and deleted_at is null;
$$;

create or replace function public.project_remaining_budget(p_project_id uuid)
returns numeric
language sql
security definer
stable
set search_path = public
as $$
  select public.project_budget_total(p_project_id) - public.project_spent_total(p_project_id);
$$;

-- ============================================================================
-- 7. Auto-update project budget_total when approved budgets change
-- ============================================================================
create or replace function public.sync_project_budget_total()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_project uuid;
begin
  if TG_OP = 'DELETE' then
    v_project := OLD.project_id;
  else
    v_project := NEW.project_id;
  end if;
  update public.projects
  set budget_total = public.project_budget_total(v_project)
  where id = v_project;
  if TG_OP = 'UPDATE' and OLD.project_id <> NEW.project_id then
    update public.projects
    set budget_total = public.project_budget_total(OLD.project_id)
    where id = OLD.project_id;
  end if;
  if TG_OP = 'DELETE' then
    return OLD;
  end if;
  return NEW;
end;
$$;

create trigger trg_sync_project_budget
  after insert or update or delete on public.project_budgets
  for each row execute function public.sync_project_budget_total();

-- ============================================================================
-- 8. Task progress rollup to project? (lightweight) - update completed_at
-- ============================================================================
create or replace function public.set_task_completed_at()
returns trigger
language plpgsql
as $$
begin
  if NEW.status = 'done' and OLD.status <> 'done' then
    NEW.completed_at := now();
    if NEW.progress < 100 then NEW.progress := 100; end if;
  end if;
  if NEW.status <> 'done' then
    NEW.completed_at := null;
  end if;
  return NEW;
end;
$$;

create trigger trg_task_completed_at
  before update on public.tasks
  for each row execute function public.set_task_completed_at();

-- ============================================================================
-- 9. Notification helper
-- ============================================================================
create or replace function public.notify_user(
  p_org_id uuid,
  p_user_id uuid,
  p_type text,
  p_title text,
  p_content text,
  p_link text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.notifications (organization_id, user_id, type, title, content, link)
  values (p_org_id, p_user_id, p_type, p_title, p_content, p_link)
  returning id into v_id;
  return v_id;
end;
$$;

-- ============================================================================
-- 10. Auto-create profile on new auth user
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone, preferred_language)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'phone',
    coalesce(new.raw_user_meta_data->>'preferred_language', 'fr')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 11. Stock movement total_cost auto-calc
-- ============================================================================
create or replace function public.calc_stock_total_cost()
returns trigger
language plpgsql
as $$
begin
  if NEW.unit_cost is not null then
    NEW.total_cost := round(NEW.quantity * NEW.unit_cost, 2);
  end if;
  return NEW;
end;
$$;

create trigger trg_stock_total_cost
  before insert or update on public.stock_movements
  for each row execute function public.calc_stock_total_cost();
