-- ============================================================================
-- BuildTrack - Indexes
-- Migration 003
-- ============================================================================

-- organization_members
create index idx_org_members_org on public.organization_members(organization_id);
create index idx_org_members_user on public.organization_members(user_id);
create index idx_org_members_status on public.organization_members(status) where deleted_at is null;

-- projects
create index idx_projects_org on public.projects(organization_id);
create index idx_projects_status on public.projects(organization_id, status) where deleted_at is null;
create index idx_projects_conducteur on public.projects(conducteur_id);

-- project_members
create index idx_project_members_project on public.project_members(project_id);
create index idx_project_members_user on public.project_members(user_id);
create index idx_project_members_org on public.project_members(organization_id);

-- budget_categories
create index idx_budget_categories_org on public.budget_categories(organization_id);

-- project_budgets
create index idx_project_budgets_project on public.project_budgets(project_id);
create index idx_project_budgets_org on public.project_budgets(organization_id);
create index idx_project_budgets_category on public.project_budgets(category_id);
create index idx_project_budgets_status on public.project_budgets(status);

-- financial_transactions
create index idx_fin_tx_org on public.financial_transactions(organization_id);
create index idx_fin_tx_project on public.financial_transactions(project_id);
create index idx_fin_tx_type on public.financial_transactions(organization_id, type);
create index idx_fin_tx_status on public.financial_transactions(organization_id, status);
create index idx_fin_tx_date on public.financial_transactions(transaction_date);
create index idx_fin_tx_author on public.financial_transactions(author_id);
create index idx_fin_tx_supplier on public.financial_transactions(supplier_id);

-- transaction_attachments
create index idx_tx_att_tx on public.transaction_attachments(transaction_id);
create index idx_tx_att_org on public.transaction_attachments(organization_id);

-- suppliers
create index idx_suppliers_org on public.suppliers(organization_id);
create index idx_suppliers_name on public.suppliers using gin (name gin_trgm_ops);

-- materials
create index idx_materials_org on public.materials(organization_id);
create index idx_materials_name on public.materials using gin (name gin_trgm_ops);

-- stock_movements
create index idx_stock_mv_org on public.stock_movements(organization_id);
create index idx_stock_mv_project on public.stock_movements(project_id);
create index idx_stock_mv_material on public.stock_movements(material_id);
create index idx_stock_mv_date on public.stock_movements(movement_date);
create index idx_stock_mv_status on public.stock_movements(status);
create index idx_stock_mv_project_material on public.stock_movements(project_id, material_id);

-- workers
create index idx_workers_org on public.workers(organization_id);
create index idx_workers_status on public.workers(organization_id, status) where deleted_at is null;
create index idx_workers_name on public.workers using gin (full_name gin_trgm_ops);

-- worker_assignments
create index idx_worker_assign_worker on public.worker_assignments(worker_id);
create index idx_worker_assign_project on public.worker_assignments(project_id);
create index idx_worker_assign_org on public.worker_assignments(organization_id);

-- attendance_records
create index idx_attendance_worker on public.attendance_records(worker_id);
create index idx_attendance_project on public.attendance_records(project_id);
create index idx_attendance_date on public.attendance_records(attendance_date);
create index idx_attendance_org on public.attendance_records(organization_id);

-- worker_payments
create index idx_worker_pay_org on public.worker_payments(organization_id);
create index idx_worker_pay_worker on public.worker_payments(worker_id);
create index idx_worker_pay_project on public.worker_payments(project_id);
create index idx_worker_pay_status on public.worker_payments(organization_id, status);
create index idx_worker_pay_date on public.worker_payments(payment_date);

-- tasks
create index idx_tasks_org on public.tasks(organization_id);
create index idx_tasks_project on public.tasks(project_id);
create index idx_tasks_assignee on public.tasks(assignee_id);
create index idx_tasks_status on public.tasks(project_id, status) where deleted_at is null;
create index idx_tasks_due on public.tasks(due_date);

-- task_updates
create index idx_task_updates_task on public.task_updates(task_id);
create index idx_task_updates_org on public.task_updates(organization_id);

-- files
create index idx_files_org on public.files(organization_id);
create index idx_files_project on public.files(project_id);

-- notifications
create index idx_notifications_user on public.notifications(user_id);
create index idx_notifications_org on public.notifications(organization_id);
create index idx_notifications_unread on public.notifications(user_id, is_read) where is_read = false;

-- audit_logs
create index idx_audit_org on public.audit_logs(organization_id);
create index idx_audit_entity on public.audit_logs(entity_type, entity_id);
create index idx_audit_user on public.audit_logs(user_id);
create index idx_audit_date on public.audit_logs(created_at);

-- invitations
create index idx_invitations_org on public.invitations(organization_id);
create index idx_invitations_email on public.invitations(email);
create index idx_invitations_token on public.invitations(token_hash);
create index idx_invitations_status on public.invitations(status);

-- soft-delete partial indexes
create index idx_projects_active on public.projects(organization_id) where deleted_at is null;
create index idx_org_members_active on public.organization_members(organization_id, user_id) where deleted_at is null;
