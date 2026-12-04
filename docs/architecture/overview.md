# Architecture Overview — BuildTrack

## 1. Principes architecturaux

- **Monolithe modulaire** : une seule application backend, modules bien séparés. Pas de microservices au lancement.
- **Supabase comme backend** : PostgreSQL + Auth + Storage + RLS + Edge Functions. Pas de backend Python au MVP.
- **Multi-tenant par RLS** : isolation des données au niveau de la base de données, pas seulement dans le frontend.
- **API-first** : le frontend web et mobile consomment la même API Supabase.
- **Offline-ready (évolution)** : brouillons locaux + file de synchronisation, mais pas au MVP.

## 2. Stack technique

### Frontend Web (Phase 1)
- **Next.js 14+** (App Router, React Server Components)
- **TypeScript** (typage strict)
- **Tailwind CSS** + **shadcn/ui** (composants accessibles)
- **React Hook Form** + **Zod** (validation)
- **TanStack Query** (cache, synchronisation)
- **Supabase JS Client** (auth, DB, storage)

### Frontend Mobile (Phase 2)
- **Flutter** (Dart)
- **supabase_flutter** (client Supabase)
- Même backend, mêmes RLS policies

### Backend
- **Supabase** (tout-en-un)
  - PostgreSQL 15+ (données)
  - Supabase Auth (email + mot de passe)
  - Supabase Storage (buckets privés)
  - RLS (Row Level Security)
  - Edge Functions (Deno) pour logique complexe (exports, alertes)
- **Pas de FastAPI au MVP** — introduire seulement si nécessaire

### Hébergement
- **Frontend Web** : Vercel (gratuit, CDN global)
- **Backend** : Supabase Cloud (région EU ou Afrique si disponible)
- **CI/CD** : GitHub Actions

## 3. Structure des dossiers

```
BuildTrack/
├── apps/
│   ├── web/                          # Next.js
│   │   ├── src/
│   │   │   ├── app/                 # App Router (pages)
│   │   │   │   ├── (auth)/          # Routes d'authentification
│   │   │   │   ├── (dashboard)/     # Routes protégées
│   │   │   │   └── api/             # Route handlers (exports)
│   │   │   ├── components/          # Composants UI
│   │   │   ├── lib/                 # Utilitaires, clients
│   │   │   ├── hooks/               # Hooks React
│   │   │   ├── stores/              # État global (Zustand)
│   │   │   └── types/               # Types TypeScript
│   │   ├── public/                  # Assets statiques
│   │   ├── tailwind.config.ts
│   │   ├── next.config.js
│   │   └── package.json
│   │
│   └── mobile/                       # Flutter (phase 2)
│       ├── lib/
│       │   ├── main.dart
│       │   ├── models/
│       │   ├── screens/
│       │   ├── widgets/
│       │   └── services/
│       └── pubspec.yaml
│
├── packages/
│   └── shared/                       # Code partagé
│       ├── types/                    # Types TypeScript/Dart
│       └── constants/                # Constantes (statuts, rôles, etc.)
│
├── supabase/
│   ├── migrations/                   # Migrations SQL versionnées
│   ├── seed/                         # Données de démonstration
│   ├── functions/                    # Edge Functions
│   └── config.toml                   # Config Supabase CLI
│
├── docs/
│   ├── architecture/
│   ├── api/
│   └── user-guide/
│
├── .env.example
├── .gitignore
└── README.md
```

## 4. Flux de données

```
┌─────────────┐     ┌─────────────┐     ┌──────────────┐
│  Next.js    │────▶│  Supabase   │────▶│  PostgreSQL  │
│  (Web)      │◀────│  (API/RLS)  │◀────│  (RLS)       │
└─────────────┘     └─────────────┘     └──────────────┘
                          │
                          ▼
                    ┌──────────────┐
                    │  Supabase    │
                    │  Storage     │
                    │  (privé)     │
                    └──────────────┘
```

- Le frontend appelle directement Supabase (pas de backend intermédiaire au MVP)
- RLS garantit l'isolation des données au niveau DB
- Les exports PDF/Excel passent par des Edge Functions (génération côté serveur)
- Les alertes sont calculées par des triggers DB + Edge Functions planifiées

## 5. Sécurité

- RLS activé sur TOUTES les tables avec données d'entreprise
- Clé `anon` côté frontend (jamais `service_role`)
- Clé `service_role` uniquement dans les Edge Functions (variables d'env)
- HTTPS/TLS obligatoire
- MFA pour les comptes administrateurs (si disponible)
- Audit log pour toutes les opérations sensibles
- Fichiers dans des buckets privés avec URLs signées (durée limitée)

## 6. Décisions techniques

| Décision | Choix | Raison |
|----------|-------|--------|
| Plateforme de lancement | Web responsive (Next.js) | Plus rapide, pas d'installation, accessible |
| Mobile natif | Flutter (phase 2) | Meilleure expérience native, réutilise le backend |
| Authentification | Email + mot de passe | Familier, fonctionne offline |
| Backend | Supabase uniquement | Tout-en-un, RLS intégré, gratuit pour commencer |
| Langue | Français au lancement | Marché camerounais |
| Devise | XAF/FCFA par défaut | Marché camerounais |
| Monnaie stockée | NUMERIC (exact) | Pas de virgule flottante |

## 7. Phases de développement

| Phase | Contenu | Durée estimée |
|-------|---------|---------------|
| Phase 1 | Architecture, schéma DB, RLS, design system | 1-2 semaines |
| Phase 2 | Auth, entreprise, invitations, permissions | 1-2 semaines |
| Phase 3 | Chantiers et affectations | 1 semaine |
| Phase 4 | Finances (budgets, recettes, dépenses, approbations) | 2-3 semaines |
| Phase 5 | Stocks, personnel, présences, tâches | 2-3 semaines |
| Phase 6 | Dashboard, alertes, historique, exports | 2 semaines |
| Phase 7 | Tests, documentation, déploiement | 1 semaine |
| Phase 8 (futur) | Flutter mobile, offline, Mobile Money | 4-6 semaines |