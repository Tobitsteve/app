# Espace Client — Rôle `client`, sécurité et test réel Supabase

## Ce qui est implémenté (code, additif, sans rien détruire)

### Migrations SQL (additives, versionnées)
- `supabase/migrations/006_client_role_and_space.sql`
  - `ALTER TYPE org_role ADD VALUE 'client'`
  - `project_clients` (relation client↔chantier dédiée, permissions, statuts)
  - `project_client_invitations` (jeton **hashé**, expiration, révocation, anti-réutilisation)
  - `project_updates`, `project_media`, `published_reports`, `client_notifications`
  - `client_suggestions`, `client_suggestion_events`
  - `set_updated_at` triggers
  - **RLS strict** sur toutes les nouvelles tables + helpers `is_project_client()`, `is_internal_member()`
- `supabase/migrations/007_client_rpc_and_storage.sql`
  - RPC `create_client_invitation(...)` (atomique, patron/admin, anti-doublon, audit)
  - RPC `accept_client_invitation(p_token_hash, p_user_id)` (atomique, vérif email, anti-réutilisation, expiration)
  - RPC `revoke_client_access(...)` (immédiat, audit)
  - RPC `set_publication(...)` (patron contrôle, allowlist tables)
  - Vue `client_published_projects` (security_invoker)

### Server actions (Next.js `app/(dashboard)/clients/actions.ts`)
- `generateInvitationToken()` : `randomBytes(32)` + SHA-256 → renvoie `{ token, tokenHash }` (jeton clair sorti **seulement** dans l'email/URL, hash stocké)
- `hashInvitationToken(token)`
- `inviteClient(formData)` : vérif patron/admin + chantier, appel RPC, envoi email, **ne prétend pas** envoyer si aucun provider
- `revokeClient(formData)`

### Envoi email d'invitation
- Structure `sendInvitationEmail(...)` prête.
- **Nécessite** `RESEND_API_KEY` ou `SENDGRID_API_KEY` ou `POSTMARK_API_KEY`.
- **Honnête** : sans provider, renvoie `ok:false`, et l'URL d'acceptation est renvoyée pour partage manuel. Aucun faux "email envoyé".

### Acceptation côté `/client`
- Page `app/(dashboard)/client/accept/page.tsx` (Suspense, `useSearchParams`, `token` URL)
- Route API `POST /api/client/accept-invitation`
  - hash côté **serveur** (`sha256`)
  - `user.id` = utilisateur authentifié côté serveur (jamais confiance au navigateur)
  - appel RPC `accept_client_invitation`
  - **ne fait pas confiance** à `project_id`/`organization_id`/`is_published` envoyés par le client
- Le client est `role=client` dans `organization_members`, **et** lié via `project_clients` (pas employé interne)

### Storage
- Fichiers dans buckets **privés** (à créer : `buildtrack-files`, `buildtrack-avatars`)
- URLs signées à durée limitée ; pas d'URL publique devinable
- Politiques Storage doivent refléter org + chantier + `is_published`/`visibility`
- Pièces privées internes non exposées au client

### Frontend
- Rôle `client` + espace `/client/...` séparé, menus internes masqués
- "Clients" (patron) `/clients`, "Retours clients" (chef) `/chef/retours-clients`
- Module suggestions (types, catégorie, pièce, statuts, réponse, décision, notes internes invisibles au client)

## Règle impérative
Une suggestion client **ne modifie jamais automatiquement** le chantier. Toute modification (budget, délais, périmètre, plans, matériaux, conception) doit être **validée par le patron** avant exécution. Sécurité appliquée côté base : le client n'a pas de droit UPDATE sur `projects`, `tasks`, `stock_movements`, `financial_transactions`, etc.

## Ce que je N'ai PAS pu exécuter ici (limites de l'environnement) — honnête

Dans cet environnement, je ne peux pas réellement :

1. **Appliquer `006`/`007` sur Supabase** (`supabase db push`) car :
   - Le binaire Supabase CLI est **bloqué par une Application Control policy** Windows
   - **Docker daemon non démarré** + pas de réseau pour puller les images Supabase
   - **Aucune clé Supabase** (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ACCESS_TOKEN`) fournie
2. **Connecter `.env.local`** à un vrai projet Supabase (aucun credential fourni ; `.env.local` absent)
3. **Tester avec comptes réels distincts** (Patron, Chef, Client A, Client B, entreprise B) car pas d'instance Supabase Auth active
4. **Envoyer un email réel** car aucun provider email configuré

**Ce qui EST vérifié ici** : `npm run lint` (0), `npm run build` (OK), `vitest` (9 tests), pages rendues (0 console error), parenthèses SQL équilibrées, contraintes alignées avec schéma réel (`unique(organization_id,user_id)`, `member_status='active'`, `deleted_at`, `has_org_role`, `set_updated_at`).

## À exécuter sur votre machine / Supabase réel

```bash
# 1. Supabase CLI installé + non bloqué
supabase login
supabase link --project-ref <votre-ref>

# 2. Appliquer les migrations (non destructif, additif)
supabase db push
# ou localement :
supabase start && supabase db reset

# 3. Storage : créer buckets PRIVÉS
#   buildtrack-files, buildtrack-avatars
#   appliquer policies Storage alignées org+chantier+is_published

# 4. Email : configurer un provider
RESEND_API_KEY=...   # ou SENDGRID_API_KEY / POSTMARK_API_KEY

# 5. .env.local (apps/web)
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...        # SERVEUR UNIQUEMENT — jamais dans le navigateur
NEXT_PUBLIC_APP_URL=http://localhost:3000
# (service_role UNIQUEMENT dans les RPC/server actions, jamais exposée)

# 6. Lancer
cd apps/web && npm install && npm run dev
```

## Tests d'acceptation réels (à exécuter sur Supabase réel, comptes distincts)

1. Patron invite client A pour chantier A → invitation ne donne accès à AUCUN autre chantier
2. Client A accepte (email correspondant) → voit uniquement contenus publiés du chantier A
3. Client A ne peut pas accéder au chantier B en changeant l'URL / les IDs de requête
4. Client A ne peut pas voir salaires, dépenses internes, stocks détaillés, présences, fiches privées ouvriers, rapports non publiés
5. Client A peut soumettre une suggestion → apparaît au chef assigné + patron autorisés
6. Chef peut répondre/transmettre, **ne peut pas** valider une modification réservée au patron
7. Patron accepte/refuse + motif → historisé ; **aucune modification de chantier sans validation**
8. Client voit réponse + statut, **pas** les notes internes
9. Patron révoque accès → client perd immédiatement accès données + fichiers
10. Client d'entreprise A ne peut lire aucune donnée d'entreprise B
11. Rôles comptable + magasinier + parcours patron/chef existants **continuent de fonctionner**
12. RLS testée séparément SELECT/INSERT/UPDATE/DELETE pour `client`
13. RPC/Storage non contournables ; `project_id`/`organization_id`/`role`/`is_published` non fiables côté client
14. Invitation : jeton aléatoire, hash stocké, expiration, révocation, anti-réutilisation, email verification, idempotent
15. Suggestion client ne modifie jamais automatiquement le chantier

## Sécurité
- RLS activé + correct sur toutes les tables privées
- `service_role` jamais au navigateur
- Pas de confiance `organization_id`/`project_id`/`user_id`/`role`/`is_published` du client
- Permissions imposées côté base/serveur
- Soft delete / archivage
- Journal d'audit complet
