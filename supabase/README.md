# BuildTrack Database (Supabase / PostgreSQL)

Multi-tenant SaaS database for small construction companies (BTP) in Cameroon.

## Structure

```
supabase/
  migrations/
    001_initial_schema.sql      -- tables, enums, helper functions
    002_rls_policies.sql       -- RLS enabled on every table + policies
    003_indexes.sql            -- performance indexes
    004_functions_triggers.sql  -- triggers, audit, stock checks, budget helpers
    005_seed_data.sql          -- demo data (XAF, Cameroun)
  README.md
```

## Key design decisions

- **Multi-tenancy**: every business table carries `organization_id`. RLS enforces strict
  tenant isolation; cross-tenant access is impossible.
- **Roles**: `patron` (full access), `admin`, `conducteur` (site manager, assigned
  projects only), `comptable` (accountant), `magasinier` (storekeeper).
- **Money**: `NUMERIC(15,2)` (never float). Quantities `NUMERIC(15,4)`.
- **IDs**: UUID (`gen_random_uuid()`).
- **Soft delete**: `deleted_at` timestamp; hard delete restricted.
- **Audit**: `audit_logs` table populated by triggers on sensitive tables.
- **Status flow**: `brouillon -> soumis -> approuve/rejete -> paye`, plus `annule`
  (reversal). Approved transactions cannot be deleted, only cancelled with a reason.
- **Stock**: cannot go negative unless the acting user is `patron`/`admin`.
- **Time**: stored in UTC (`timestamptz`), displayed in company timezone
  (`organizations.timezone`, default `Africa/Douala`).

## Applying migrations

```bash
supabase db reset          # local
# or
supabase migration up      # remote
```

Migrations must be applied in numeric order.

## Demo credentials (seed)

| Role        | Email                  | Password      |
|-------------|------------------------|---------------|
| Patron      | patron@btpdemo.cm      | DemoPass123!  |
| Conducteur  | conducteur@btpdemo.cm  | DemoPass123!  |
| Comptable   | comptable@btpdemo.cm   | DemoPass123!  |
| Magasinier  | magasinier@btpdemo.cm  | DemoPass123!  |

Organization: `BTP Cameroun Demo SARL` (Douala, XAF).

## Helper functions (budget/stock)

- `stock_level(project_id, material_id)` -> current stock
- `project_budget_total(project_id)`, `project_spent_total(project_id)`,
  `project_income_total(project_id)`, `project_remaining_budget(project_id)`

## Notes

- `profiles.id` references `auth.users(id)`; seed inserts demo auth users.
- Conducteur access is limited to assigned projects via `project_members` /
  `projects.conducteur_id`.
- RLS helper functions are `SECURITY DEFINER` to avoid recursion.
