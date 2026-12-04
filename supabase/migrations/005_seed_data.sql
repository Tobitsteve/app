-- ============================================================================
-- BuildTrack - Seed Data (Demo)
-- Migration 005
-- Cameroonian construction company demo data, currency XAF
-- ============================================================================

-- Demo auth users
insert into auth.users (id, instance_id, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data, is_super_admin, role, aud)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'patron@btpdemo.cm', crypt('DemoPass123!', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Jean-Paul Mballa","phone":"+237670000001"}'::jsonb, false, 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'conducteur@btpdemo.cm', crypt('DemoPass123!', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Marie Ngo Biyong","phone":"+237670000002"}'::jsonb, false, 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', 'comptable@btpdemo.cm', crypt('DemoPass123!', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Pierre Fotso","phone":"+237670000003"}'::jsonb, false, 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', '00000000-0000-0000-0000-000000000000', 'magasinier@btpdemo.cm', crypt('DemoPass123!', gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Alice Tchinda","phone":"+237670000004"}'::jsonb, false, 'authenticated', 'authenticated')
on conflict (id) do nothing;

-- profiles
insert into public.profiles (id, email, full_name, phone, preferred_language)
values
  ('11111111-1111-1111-1111-111111111111', 'patron@btpdemo.cm', 'Jean-Paul Mballa', '+237670000001', 'fr'),
  ('22222222-2222-2222-2222-222222222222', 'conducteur@btpdemo.cm', 'Marie Ngo Biyong', '+237670000002', 'fr'),
  ('33333333-3333-3333-3333-333333333333', 'comptable@btpdemo.cm', 'Pierre Fotso', '+237670000003', 'fr'),
  ('44444444-4444-4444-4444-444444444444', 'magasinier@btpdemo.cm', 'Alice Tchinda', '+237670000004', 'fr')
on conflict (id) do update set
  email = excluded.email,
  full_name = excluded.full_name,
  phone = excluded.phone,
  preferred_language = excluded.preferred_language;

-- organization
insert into public.organizations (id, name, slug, legal_name, registration_number, tax_id, address, city, region, country, phone, email, currency, timezone, created_by)
values (
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'BTP Cameroun Demo SARL',
  'btp-cameroun-demo',
  'BTP Cameroun Demo SARL',
  'RCCM/DLA/2024/001',
  'M052412345678X',
  'Akwa, Boulevard de la Liberté',
  'Douala',
  'Littoral',
  'CM',
  '+237233000000',
  'contact@btpdemo.cm',
  'XAF',
  'Africa/Douala',
  '11111111-1111-1111-1111-111111111111'
)
on conflict (id) do nothing;

-- memberships
insert into public.organization_members (organization_id, user_id, role, status, joined_at, invited_by)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'patron', 'active', now(), '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'conducteur', 'active', now(), '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'comptable', 'active', now(), '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '44444444-4444-4444-4444-444444444444', 'magasinier', 'active', now(), '11111111-1111-1111-1111-111111111111')
on conflict (organization_id, user_id) do nothing;

-- budget categories
insert into public.budget_categories (id, organization_id, name, description, display_order, is_active, created_by)
values
  ('b1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Matériaux', 'Achat de matériaux de construction', 1, true, '11111111-1111-1111-1111-111111111111'),
  ('b1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Main d''œuvre', 'Salaires et paiements ouvriers', 2, true, '11111111-1111-1111-1111-111111111111'),
  ('b1000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Transport', 'Transport et logistique', 3, true, '11111111-1111-1111-1111-111111111111'),
  ('b1000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Équipement', 'Location/achat équipement', 4, true, '11111111-1111-1111-1111-111111111111'),
  ('b1000000-0000-0000-0000-000000000005', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Divers', 'Frais divers', 5, true, '11111111-1111-1111-1111-111111111111')
on conflict (organization_id, name) do nothing;

-- projects
insert into public.projects (id, organization_id, name, code, description, location, client_name, client_contact, start_date, planned_end_date, status, conducteur_id, created_by)
values
  ('p1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Villa Bastos', 'VB-001', 'Construction villa 4 chambres à Bastos', 'Bastos, Yaoundé', 'M. Atangana', '+237699000001', '2026-01-15', '2026-06-30', 'active', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111'),
  ('p1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Immeuble Akwa', 'IA-002', 'Immeuble R+3 à Akwa', 'Akwa, Douala', 'SCI Douala Invest', '+237699000002', '2026-02-01', '2026-12-31', 'active', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111')
on conflict (organization_id, code) do nothing;

-- project_members
insert into public.project_members (organization_id, project_id, user_id, role, status, assigned_by)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'manager', 'active', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'member', 'active', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'manager', 'active', '11111111-1111-1111-1111-111111111111')
on conflict (project_id, user_id) do nothing;

-- suppliers
insert into public.suppliers (id, organization_id, name, contact_person, phone, email, address, city, is_active, created_by)
values
  ('s1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Cimenterie du Cameroun', 'M. Essomba', '+237233111111', 'ventes@cimencam.cm', 'Bonabéri', 'Douala', true, '11111111-1111-1111-1111-111111111111'),
  ('s1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Quincaillerie Centrale', 'Mme Nkodo', '+237233222222', 'info@quincaillerie.cm', 'Akwa', 'Douala', true, '11111111-1111-1111-1111-111111111111'),
  ('s1000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Bois & Fer SARL', 'M. Talla', '+237233333333', 'contact@boisfer.cm', 'Mvan', 'Yaoundé', true, '11111111-1111-1111-1111-111111111111')
;

-- materials
insert into public.materials (id, organization_id, name, code, unit, description, min_threshold, is_active, created_by)
values
  ('m1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Ciment CPJ 35', 'CIM-CPJ35', 'sac 50kg', 'Ciment Portland composé', 50, true, '11111111-1111-1111-1111-111111111111'),
  ('m1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Fer à béton 12mm', 'FER-12', 'barre 12m', 'Fer à béton haute adhérence', 100, true, '11111111-1111-1111-1111-111111111111'),
  ('m1000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Sable de rivière', 'SAB-RIV', 'm3', 'Sable pour béton', 20, true, '11111111-1111-1111-1111-111111111111'),
  ('m1000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Gravillon 15/25', 'GRAV-1525', 'm3', 'Gravillon concassé', 20, true, '11111111-1111-1111-1111-111111111111'),
  ('m1000000-0000-0000-0000-000000000005', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Parpaing 20cm', 'PARP-20', 'unité', 'Parpaing creux 20cm', 500, true, '11111111-1111-1111-1111-111111111111')
on conflict (organization_id, name) do nothing;

-- workers
insert into public.workers (id, organization_id, full_name, phone, trade, skill_level, daily_rate, payment_mode, status, hire_date, created_by)
values
  ('w1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Jean Mbarga', '+237680000001', 'Maçon', 'qualifié', 5000, 'journalier', 'active', '2026-01-10', '11111111-1111-1111-1111-111111111111'),
  ('w1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Paul Essomba', '+237680000002', 'Ferrailleur', 'qualifié', 5500, 'journalier', 'active', '2026-01-12', '11111111-1111-1111-1111-111111111111'),
  ('w1000000-0000-0000-0000-000000000003', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Marcel Ndi', '+237680000003', 'Charpentier', 'qualifié', 6000, 'journalier', 'active', '2026-01-15', '11111111-1111-1111-1111-111111111111'),
  ('w1000000-0000-0000-0000-000000000004', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'André Fouda', '+237680000004', 'Aide-maçon', 'aide', 3000, 'journalier', 'active', '2026-01-20', '11111111-1111-1111-1111-111111111111')
on conflict (id) do nothing;

-- worker assignments
insert into public.worker_assignments (organization_id, worker_id, project_id, role_on_site, start_date, status, assigned_by)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'w1000000-0000-0000-0000-000000000001', 'p1000000-0000-0000-0000-000000000001', 'Maçon principal', '2026-01-15', 'active', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'w1000000-0000-0000-0000-000000000002', 'p1000000-0000-0000-0000-000000000001', 'Ferrailleur', '2026-01-15', 'active', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'w1000000-0000-0000-0000-000000000003', 'p1000000-0000-0000-0000-000000000002', 'Charpentier', '2026-02-01', 'active', '11111111-1111-1111-1111-111111111111')
;

-- budget (approved) for projects
insert into public.project_budgets (organization_id, project_id, category_id, amount, version, effective_date, status, author_id, approved_by, approved_at)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', 15000000, 1, '2026-01-15', 'approved', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000002', 8000000, 1, '2026-01-15', 'approved', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-000000000001', 40000000, 1, '2026-02-01', 'approved', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', now())
;

-- financial transactions
insert into public.financial_transactions (organization_id, project_id, type, amount, category_id, transaction_date, description, status, author_id, approver_id, approved_at)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'depense', 2500000, 'b1000000-0000-0000-0000-000000000001', '2026-01-20', 'Achat ciment 100 sacs', 'approuve', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'depense', 1200000, 'b1000000-0000-0000-0000-000000000003', '2026-01-22', 'Transport matériaux', 'paye', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'recette', 5000000, null, '2026-01-25', 'Acompte client', 'approuve', '33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'depense', 800000, 'b1000000-0000-0000-0000-000000000002', '2026-01-28', 'Salaires semaine 4', 'brouillon', '22222222-2222-2222-2222-222222222222', null, null)
;

-- stock movements
insert into public.stock_movements (organization_id, project_id, material_id, movement_type, quantity, unit_cost, movement_date, status, author_id, validator_id, validated_at)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'm1000000-0000-0000-0000-000000000001', 'entree', 100, 5000, '2026-01-20', 'validated', '44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'm1000000-0000-0000-0000-000000000001', 'sortie', 30, null, '2026-01-25', 'validated', '22222222-2222-2222-2222-222222222222', '44444444-4444-4444-4444-444444444444', now()),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'm1000000-0000-0000-0000-000000000002', 'entree', 200, 3500, '2026-01-21', 'validated', '44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', now())
;

-- attendance
insert into public.attendance_records (organization_id, worker_id, project_id, attendance_date, status, hours_worked, author_id)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'w1000000-0000-0000-0000-000000000001', 'p1000000-0000-0000-0000-000000000001', '2026-01-20', 'present', 8, '22222222-2222-2222-2222-222222222222'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'w1000000-0000-0000-0000-000000000002', 'p1000000-0000-0000-0000-000000000001', '2026-01-20', 'present', 8, '22222222-2222-2222-2222-222222222222'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'w1000000-0000-0000-0000-000000000001', 'p1000000-0000-0000-0000-000000000001', '2026-01-21', 'late', 6, '22222222-2222-2222-2222-222222222222')
on conflict (worker_id, project_id, attendance_date) do nothing;

-- tasks
insert into public.tasks (organization_id, project_id, title, description, assignee_id, priority, status, progress, weight, start_date, due_date, created_by)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'Fondations', 'Réalisation des fondations', '22222222-2222-2222-2222-222222222222', 'high', 'done', 100, 3, '2026-01-15', '2026-02-15', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'Élévation murs RDC', 'Montage des murs rez-de-chaussée', '22222222-2222-2222-2222-222222222222', 'high', 'in_progress', 60, 4, '2026-02-16', '2026-03-30', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'p1000000-0000-0000-0000-000000000001', 'Dalle RDC', 'Coulage dalle RDC', '22222222-2222-2222-2222-222222222222', 'medium', 'todo', 0, 2, '2026-04-01', '2026-04-15', '11111111-1111-1111-1111-111111111111')
;

-- notifications
insert into public.notifications (organization_id, user_id, type, title, content, link)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'info', 'Bienvenue', 'Bienvenue sur BuildTrack Demo', '/dashboard'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'task', 'Nouvelle tâche', 'Élévation murs RDC à 60%', '/projects/p1000000-0000-0000-0000-000000000001/tasks')
;

-- invitations (sample pending)
insert into public.invitations (organization_id, email, role, token_hash, expires_at, status, invited_by)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'nouveau@btpdemo.cm', 'conducteur', encode(digest('demo-token-1', 'sha256'), 'hex'), now() + interval '7 days', 'pending', '11111111-1111-1111-1111-111111111111')
;
