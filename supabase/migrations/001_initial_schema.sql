-- ============================================================================
-- BuildTrack - Initial Schema
-- Multi-tenant SaaS for small construction companies (BTP) in Cameroon
-- Migration 001: tables, enums, helper functions
-- ============================================================================

-- Extensions
create extension if not exists "pgcrypto";
create extension if not exists "pg_trgm";

-- ============================================================================
-- ENUM TYPES
-- ============================================================================

create type public.org_role as enum (
  'patron', 'admin', 'conducteur', 'comptable', 'magasinier'
);

create type public.member_status as enum (
  'active', 'suspended', 'invited', 'removed'
);

create type public.project_status as enum (
  'draft', 'active', 'paused', 'completed', 'archived'
);

create type public.project_member_role as enum (
  'manager', 'member', 'viewer'
);

create type public.transaction_type as enum (
  'recette', 'depense'
);

create type public.transaction_status as enum (
  'brouillon', 'soumis', 'approuve', 'rejete', 'paye', 'annule'
);

create type public.movement_type as enum (
  'entree', 'sortie', 'transfert', 'ajustement'
);

create type public.movement_status as enum (
  'pending', 'validated', 'rejected'
);

create type public.worker_status as enum (
  'active', 'inactive', 'archived'
);

create type public.payment_mode as enum (
  'journalier', 'forfait', 'mensuel'
);

create type public.task_status as enum (
  'todo', 'in_progress', 'blocked', 'done', 'cancelled'
);

create type public.task_priority as enum (
  'low', 'medium', 'high', 'urgent'
);

create type public.attendance_status as enum (
  'present', 'absent', 'late', 'half_day'
);

create type public.invitation_status as enum (
  'pending', 'accepted', 'expired', 'revoked'
);

create type public.budget_status as enum (
  'draft', 'submitted', 'approved', 'rejected'
);

create type public.payment_status as enum (
  'brouillon', 'soumis', 'approuve', 'rejete', 'paye', 'annule'
);

-- ============================================================================
-- TABLES
-- ============================================================================

-- profiles (linked to auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  phone text,
  avatar_url text,
  preferred_language text not null default 'fr',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- organizations
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  legal_name text,
  registration_number text,        -- RCCM
  tax_id text,                     -- NIU
  address text,
  city text,
  region text,
  country text not null default 'CM',
  phone text,
  email text,
  logo_url text,
  currency text not null default 'XAF',
  timezone text not null default 'Africa/Douala',
  settings jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- organization_members
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.org_role not null default 'conducteur',
  permissions jsonb not null default '{}'::jsonb,
  status public.member_status not null default 'active',
  invited_by uuid references public.profiles(id),
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, user_id)
);

-- projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  code text,
  description text,
  location text,
  client_name text,
  client_contact text,
  start_date date,
  planned_end_date date,
  actual_end_date date,
  status public.project_status not null default 'draft',
  budget_total numeric(15,2) not null default 0,
  conducteur_id uuid references public.profiles(id),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, code)
);

-- project_members
create table public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role public.project_member_role not null default 'member',
  permissions jsonb not null default '{}'::jsonb,
  status public.member_status not null default 'active',
  assigned_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (project_id, user_id)
);

-- budget_categories
create table public.budget_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  description text,
  display_order int not null default 0,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, name)
);

-- project_budgets
create table public.project_budgets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  category_id uuid references public.budget_categories(id),
  amount numeric(15,2) not null check (amount >= 0),
  version int not null default 1,
  effective_date date not null default current_date,
  notes text,
  status public.budget_status not null default 'draft',
  author_id uuid references public.profiles(id),
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- suppliers
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  contact_person text,
  phone text,
  email text,
  address text,
  city text,
  tax_id text,
  notes text,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- materials
create table public.materials (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  code text,
  unit text not null default 'unité',
  description text,
  min_threshold numeric(15,4) not null default 0,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (organization_id, name)
);

-- financial_transactions
create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid references public.projects(id),
  type public.transaction_type not null,
  amount numeric(15,2) not null check (amount > 0),
  currency text not null default 'XAF',
  category_id uuid references public.budget_categories(id),
  transaction_date date not null default current_date,
  description text,
  reference text,
  status public.transaction_status not null default 'brouillon',
  payment_method text,
  supplier_id uuid references public.suppliers(id),
  author_id uuid not null references public.profiles(id),
  approver_id uuid references public.profiles(id),
  approved_at timestamptz,
  cancellation_reason text,
  cancelled_by uuid references public.profiles(id),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- transaction_attachments
create table public.transaction_attachments (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.financial_transactions(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  file_path text not null,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  attachment_type text,
  metadata jsonb not null default '{}'::jsonb,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- stock_movements
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id),
  material_id uuid not null references public.materials(id),
  movement_type public.movement_type not null,
  quantity numeric(15,4) not null check (quantity <> 0 and (movement_type = 'ajustement' or quantity > 0)),
  unit_cost numeric(15,2),
  total_cost numeric(15,2),
  movement_date timestamptz not null default now(),
  from_project_id uuid references public.projects(id),
  to_project_id uuid references public.projects(id),
  notes text,
  status public.movement_status not null default 'pending',
  author_id uuid not null references public.profiles(id),
  validator_id uuid references public.profiles(id),
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- workers
create table public.workers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null,
  phone text,
  email text,
  trade text,
  skill_level text,
  daily_rate numeric(15,2),
  payment_mode public.payment_mode not null default 'journalier',
  bank_info jsonb not null default '{}'::jsonb,
  status public.worker_status not null default 'active',
  hire_date date,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- worker_assignments
create table public.worker_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  worker_id uuid not null references public.workers(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  role_on_site text,
  start_date date not null,
  end_date date,
  daily_rate_override numeric(15,2),
  status text not null default 'active',
  assigned_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (end_date is null or end_date >= start_date)
);

-- attendance_records
create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  worker_id uuid not null references public.workers(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  attendance_date date not null,
  status public.attendance_status not null default 'present',
  hours_worked numeric(8,2) not null default 0,
  overtime_hours numeric(8,2) not null default 0,
  notes text,
  author_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (worker_id, project_id, attendance_date)
);

-- worker_payments
create table public.worker_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  worker_id uuid not null references public.workers(id),
  project_id uuid references public.projects(id),
  amount numeric(15,2) not null check (amount > 0),
  payment_date date not null default current_date,
  period_start date,
  period_end date,
  status public.payment_status not null default 'brouillon',
  reference text,
  payment_method text,
  notes text,
  author_id uuid not null references public.profiles(id),
  approver_id uuid references public.profiles(id),
  approved_at timestamptz,
  cancellation_reason text,
  cancelled_by uuid references public.profiles(id),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- tasks
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text,
  assignee_id uuid references public.profiles(id),
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'todo',
  progress int not null default 0 check (progress between 0 and 100),
  weight numeric(5,2) not null default 1,
  start_date date,
  due_date date,
  completed_at timestamptz,
  parent_task_id uuid references public.tasks(id),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- task_updates
create table public.task_updates (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  progress int not null check (progress between 0 and 100),
  comment text,
  author_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

-- files
create table public.files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid references public.projects(id),
  storage_path text not null,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  category text,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null default 'info',
  title text not null,
  content text,
  link text,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- audit_logs
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id),
  user_id uuid references public.profiles(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb,
  reason text,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

-- invitations
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text,
  phone text,
  role public.org_role not null default 'conducteur',
  token_hash text not null,
  expires_at timestamptz not null,
  status public.invitation_status not null default 'pending',
  invited_by uuid references public.profiles(id),
  accepted_by uuid references public.profiles(id),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);

-- ============================================================================
-- HELPER FUNCTIONS (security definer, used by RLS)
-- ============================================================================

create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members om
    where om.organization_id = p_org_id
      and om.user_id = auth.uid()
      and om.status = 'active'
      and om.deleted_at is null
  );
$$;

create or replace function public.has_org_role(p_org_id uuid, p_roles text[])
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members om
    where om.organization_id = p_org_id
      and om.user_id = auth.uid()
      and om.status = 'active'
      and om.deleted_at is null
      and om.role::text = any (p_roles)
  );
$$;

create or replace function public.current_org_role(p_org_id uuid)
returns text
language sql
security definer
stable
set search_path = public
as $$
  select om.role::text
  from public.organization_members om
  where om.organization_id = p_org_id
    and om.user_id = auth.uid()
    and om.status = 'active'
    and om.deleted_at is null
  limit 1;
$$;

create or replace function public.is_project_member(p_project_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    join public.projects p on p.id = pm.project_id
    where pm.project_id = p_project_id
      and pm.user_id = auth.uid()
      and pm.status = 'active'
      and pm.deleted_at is null
      and p.deleted_at is null
  );
$$;

create or replace function public.can_access_project(p_project_id uuid)
returns boolean
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_org uuid;
  v_role text;
begin
  select organization_id into v_org
  from public.projects
  where id = p_project_id and deleted_at is null;

  if v_org is null then
    return false;
  end if;

  if not public.is_org_member(v_org) then
    return false;
  end if;

  v_role := public.current_org_role(v_org);

  -- Patron, admin and comptable see all projects in the org
  if v_role in ('patron', 'admin', 'comptable', 'magasinier') then
    return true;
  end if;

  -- Conducteur: only assigned projects
  if v_role = 'conducteur' then
    if exists (
      select 1 from public.project_members pm
      where pm.project_id = p_project_id
        and pm.user_id = auth.uid()
        and pm.status = 'active'
        and pm.deleted_at is null
    ) then
      return true;
    end if;
    if exists (
      select 1 from public.projects p
      where p.id = p_project_id and p.conducteur_id = auth.uid()
    ) then
      return true;
    end if;
    return false;
  end if;

  return true;
end;
$$;

create or replace function public.is_project_manager(p_project_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.user_id = auth.uid()
      and pm.role = 'manager'
      and pm.status = 'active'
      and pm.deleted_at is null
  )
  or exists (
    select 1 from public.projects p
    join public.organization_members om on om.organization_id = p.organization_id
    where p.id = p_project_id
      and om.user_id = auth.uid()
      and om.role::text in ('patron','admin')
      and om.status = 'active'
  );
$$;

-- updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Apply updated_at triggers to all tables with updated_at
do $$
declare
  t text;
begin
  for t in
    select table_name from information_schema.columns
    where table_schema = 'public'
      and column_name = 'updated_at'
  loop
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t, t
    );
  end loop;
end;
$$;
