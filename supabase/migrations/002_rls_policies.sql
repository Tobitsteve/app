-- ============================================================================
-- BuildTrack - RLS Policies
-- Migration 002: strict tenant isolation + role-based access
-- ============================================================================

-- Enable RLS on every table
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.budget_categories enable row level security;
alter table public.project_budgets enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.transaction_attachments enable row level security;
alter table public.suppliers enable row level security;
alter table public.materials enable row level security;
alter table public.stock_movements enable row level security;
alter table public.workers enable row level security;
alter table public.worker_assignments enable row level security;
alter table public.attendance_records enable row level security;
alter table public.worker_payments enable row level security;
alter table public.tasks enable row level security;
alter table public.task_updates enable row level security;
alter table public.files enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.invitations enable row level security;

-- ============================================================================
-- profiles
-- ============================================================================
create policy "profiles_select_own_or_org"
  on public.profiles for select
  using (
    id = auth.uid()
    or exists (
      select 1 from public.organization_members om1
      join public.organization_members om2 on om2.organization_id = om1.organization_id
      where om1.user_id = auth.uid() and om2.user_id = profiles.id
        and om1.status = 'active' and om2.status = 'active'
        and om1.deleted_at is null and om2.deleted_at is null
    )
  );

create policy "profiles_update_own"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "profiles_insert_self"
  on public.profiles for insert
  with check (id = auth.uid());

-- ============================================================================
-- organizations
-- ============================================================================
create policy "organizations_select_member"
  on public.organizations for select
  using (public.is_org_member(id));

create policy "organizations_update_admin"
  on public.organizations for update
  using (public.has_org_role(id, array['patron','admin']))
  with check (public.has_org_role(id, array['patron','admin']));

create policy "organizations_insert_authenticated"
  on public.organizations for insert
  with check (auth.uid() is not null);

-- ============================================================================
-- organization_members
-- ============================================================================
create policy "org_members_select_member"
  on public.organization_members for select
  using (public.is_org_member(organization_id));

create policy "org_members_insert_admin"
  on public.organization_members for insert
  with check (public.has_org_role(organization_id, array['patron','admin']));

create policy "org_members_update_admin"
  on public.organization_members for update
  using (public.has_org_role(organization_id, array['patron','admin']))
  with check (public.has_org_role(organization_id, array['patron','admin']));

create policy "org_members_delete_admin"
  on public.organization_members for delete
  using (public.has_org_role(organization_id, array['patron','admin']));

-- ============================================================================
-- projects
-- ============================================================================
create policy "projects_select_access"
  on public.projects for select
  using (
    public.is_org_member(organization_id)
    and public.can_access_project(id)
  );

create policy "projects_insert_manager"
  on public.projects for insert
  with check (
    public.has_org_role(organization_id, array['patron','admin','conducteur'])
  );

create policy "projects_update_manager"
  on public.projects for update
  using (
    public.has_org_role(organization_id, array['patron','admin'])
    or (public.has_org_role(organization_id, array['conducteur']) and public.can_access_project(id))
  )
  with check (
    public.has_org_role(organization_id, array['patron','admin'])
    or (public.has_org_role(organization_id, array['conducteur']) and public.can_access_project(id))
  );

create policy "projects_delete_admin"
  on public.projects for delete
  using (public.has_org_role(organization_id, array['patron','admin']));

-- ============================================================================
-- project_members
-- ============================================================================
create policy "project_members_select"
  on public.project_members for select
  using (
    public.is_org_member(organization_id)
    and public.can_access_project(project_id)
  );

create policy "project_members_manage"
  on public.project_members for all
  using (
    public.has_org_role(organization_id, array['patron','admin'])
    or public.is_project_manager(project_id)
  )
  with check (
    public.has_org_role(organization_id, array['patron','admin'])
    or public.is_project_manager(project_id)
  );

-- ============================================================================
-- budget_categories
-- ============================================================================
create policy "budget_categories_select"
  on public.budget_categories for select
  using (public.is_org_member(organization_id));

create policy "budget_categories_manage"
  on public.budget_categories for all
  using (public.has_org_role(organization_id, array['patron','admin','comptable']))
  with check (public.has_org_role(organization_id, array['patron','admin','comptable']));

-- ============================================================================
-- project_budgets
-- ============================================================================
create policy "project_budgets_select"
  on public.project_budgets for select
  using (
    public.is_org_member(organization_id)
    and public.can_access_project(project_id)
  );

create policy "project_budgets_insert"
  on public.project_budgets for insert
  with check (
    public.has_org_role(organization_id, array['patron','admin','comptable','conducteur'])
    and public.can_access_project(project_id)
  );

create policy "project_budgets_update"
  on public.project_budgets for update
  using (
    public.has_org_role(organization_id, array['patron','admin','comptable'])
    or (author_id = auth.uid() and status = 'draft')
  )
  with check (
    public.has_org_role(organization_id, array['patron','admin','comptable'])
    or (author_id = auth.uid() and status in ('draft','submitted'))
  );

create policy "project_budgets_delete"
  on public.project_budgets for delete
  using (
    public.has_org_role(organization_id, array['patron','admin'])
    and status = 'draft'
  );

-- ============================================================================
-- financial_transactions
-- ============================================================================
create policy "fin_tx_select"
  on public.financial_transactions for select
  using (
    public.is_org_member(organization_id)
    and (project_id is null or public.can_access_project(project_id))
  );

create policy "fin_tx_insert"
  on public.financial_transactions for insert
  with check (
    public.has_org_role(organization_id, array['patron','admin','comptable','conducteur','magasinier'])
    and (project_id is null or public.can_access_project(project_id))
    and author_id = auth.uid()
  );

create policy "fin_tx_update"
  on public.financial_transactions for update
  using (
    public.is_org_member(organization_id)
    and (project_id is null or public.can_access_project(project_id))
    and (
      public.has_org_role(organization_id, array['patron','admin','comptable'])
      or author_id = auth.uid()
    )
  )
  with check (
    public.is_org_member(organization_id)
    and (project_id is null or public.can_access_project(project_id))
  );

-- Hard delete blocked by trigger; policy allows only draft by author/admin
create policy "fin_tx_delete"
  on public.financial_transactions for delete
  using (
    status = 'brouillon'
    and (public.has_org_role(organization_id, array['patron','admin']) or author_id = auth.uid())
  );

-- ============================================================================
-- transaction_attachments
-- ============================================================================
create policy "tx_att_select"
  on public.transaction_attachments for select
  using (
    public.is_org_member(organization_id)
  );

create policy "tx_att_insert"
  on public.transaction_attachments for insert
  with check (
    public.is_org_member(organization_id)
  );

create policy "tx_att_delete"
  on public.transaction_attachments for delete
  using (
    public.has_org_role(organization_id, array['patron','admin','comptable'])
    or uploaded_by = auth.uid()
  );

-- ============================================================================
-- suppliers
-- ============================================================================
create policy "suppliers_select"
  on public.suppliers for select
  using (public.is_org_member(organization_id));

create policy "suppliers_manage"
  on public.suppliers for all
  using (public.has_org_role(organization_id, array['patron','admin','comptable','magasinier']))
  with check (public.has_org_role(organization_id, array['patron','admin','comptable','magasinier']));

-- ============================================================================
-- materials
-- ============================================================================
create policy "materials_select"
  on public.materials for select
  using (public.is_org_member(organization_id));

create policy "materials_manage"
  on public.materials for all
  using (public.has_org_role(organization_id, array['patron','admin','magasinier']))
  with check (public.has_org_role(organization_id, array['patron','admin','magasinier']));

-- ============================================================================
-- stock_movements
-- ============================================================================
create policy "stock_mv_select"
  on public.stock_movements for select
  using (
    public.is_org_member(organization_id)
    and public.can_access_project(project_id)
  );

create policy "stock_mv_insert"
  on public.stock_movements for insert
  with check (
    public.has_org_role(organization_id, array['patron','admin','magasinier','conducteur'])
    and public.can_access_project(project_id)
    and author_id = auth.uid()
  );

create policy "stock_mv_update"
  on public.stock_movements for update
  using (
    public.is_org_member(organization_id)
    and public.can_access_project(project_id)
    and (
      public.has_org_role(organization_id, array['patron','admin','magasinier'])
      or (author_id = auth.uid() and status = 'pending')
    )
  )
  with check (
    public.is_org_member(organization_id)
    and public.can_access_project(project_id)
  );

create policy "stock_mv_delete"
  on public.stock_movements for delete
  using (
    status = 'pending'
    and (public.has_org_role(organization_id, array['patron','admin']) or author_id = auth.uid())
  );

-- ============================================================================
-- workers
-- ============================================================================
create policy "workers_select"
  on public.workers for select
  using (public.is_org_member(organization_id));

create policy "workers_manage"
  on public.workers for all
  using (public.has_org_role(organization_id, array['patron','admin','comptable']))
  with check (public.has_org_role(organization_id, array['patron','admin','comptable']));

-- ============================================================================
-- worker_assignments
-- ============================================================================
create policy "worker_assign_select"
  on public.worker_assignments for select
  using (public.is_org_member(organization_id));

create policy "worker_assign_manage"
  on public.worker_assignments for all
  using (public.has_org_role(organization_id, array['patron','admin','conducteur']))
  with check (public.has_org_role(organization_id, array['patron','admin','conducteur']));

-- ============================================================================
-- attendance_records
-- ============================================================================
create policy "attendance_select"
  on public.attendance_records for select
  using (public.is_org_member(organization_id));

create policy "attendance_insert"
  on public.attendance_records for insert
  with check (
    public.has_org_role(organization_id, array['patron','admin','conducteur','magasinier'])
    and author_id = auth.uid()
  );

create policy "attendance_update"
  on public.attendance_records for update
  using (
    public.has_org_role(organization_id, array['patron','admin','conducteur'])
    or author_id = auth.uid()
  )
  with check (public.is_org_member(organization_id));

create policy "attendance_delete"
  on public.attendance_records for delete
  using (public.has_org_role(organization_id, array['patron','admin']));

-- ============================================================================
-- worker_payments
-- ============================================================================
create policy "worker_pay_select"
  on public.worker_payments for select
  using (public.is_org_member(organization_id));

create policy "worker_pay_insert"
  on public.worker_payments for insert
  with check (
    public.has_org_role(organization_id, array['patron','admin','comptable'])
    and author_id = auth.uid()
  );

create policy "worker_pay_update"
  on public.worker_payments for update
  using (
    public.has_org_role(organization_id, array['patron','admin','comptable'])
    or (author_id = auth.uid() and status = 'brouillon')
  )
  with check (public.is_org_member(organization_id));

create policy "worker_pay_delete"
  on public.worker_payments for delete
  using (
    status = 'brouillon'
    and (public.has_org_role(organization_id, array['patron','admin']) or author_id = auth.uid())
  );

-- ============================================================================
-- tasks
-- ============================================================================
create policy "tasks_select"
  on public.tasks for select
  using (
    public.is_org_member(organization_id)
    and public.can_access_project(project_id)
  );

create policy "tasks_insert"
  on public.tasks for insert
  with check (
    public.is_org_member(organization_id)
    and public.can_access_project(project_id)
  );

create policy "tasks_update"
  on public.tasks for update
  using (
    public.is_org_member(organization_id)
    and public.can_access_project(project_id)
  )
  with check (
    public.is_org_member(organization_id)
    and public.can_access_project(project_id)
  );

create policy "tasks_delete"
  on public.tasks for delete
  using (
    public.has_org_role(organization_id, array['patron','admin','conducteur'])
  );

-- ============================================================================
-- task_updates
-- ============================================================================
create policy "task_updates_select"
  on public.task_updates for select
  using (
    public.is_org_member(organization_id)
  );

create policy "task_updates_insert"
  on public.task_updates for insert
  with check (
    public.is_org_member(organization_id)
    and author_id = auth.uid()
  );

-- ============================================================================
-- files
-- ============================================================================
create policy "files_select"
  on public.files for select
  using (
    public.is_org_member(organization_id)
    and (project_id is null or public.can_access_project(project_id))
  );

create policy "files_insert"
  on public.files for insert
  with check (
    public.is_org_member(organization_id)
    and (project_id is null or public.can_access_project(project_id))
  );

create policy "files_delete"
  on public.files for delete
  using (
    public.has_org_role(organization_id, array['patron','admin'])
    or uploaded_by = auth.uid()
  );

-- ============================================================================
-- notifications
-- ============================================================================
create policy "notifications_select_own"
  on public.notifications for select
  using (user_id = auth.uid());

create policy "notifications_insert_org"
  on public.notifications for insert
  with check (public.is_org_member(organization_id));

create policy "notifications_update_own"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notifications_delete_own"
  on public.notifications for delete
  using (user_id = auth.uid());

-- ============================================================================
-- audit_logs (read-only for admins; insert via security definer triggers)
-- ============================================================================
create policy "audit_logs_select_admin"
  on public.audit_logs for select
  using (
    organization_id is not null
    and public.has_org_role(organization_id, array['patron','admin','comptable'])
  );

create policy "audit_logs_insert_service"
  on public.audit_logs for insert
  with check (true);

-- ============================================================================
-- invitations
-- ============================================================================
create policy "invitations_select_admin"
  on public.invitations for select
  using (public.has_org_role(organization_id, array['patron','admin']));

create policy "invitations_manage_admin"
  on public.invitations for all
  using (public.has_org_role(organization_id, array['patron','admin']))
  with check (public.has_org_role(organization_id, array['patron','admin']));
