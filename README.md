# BuildTrack

**Plateforme SaaS de gestion et de suivi des petites entreprises du BTP**

**Chaque chantier sous contrôle.**

> Remplacer les cahiers, feuilles Excel et conversations WhatsApp par un outil de pilotage simple, fiable et sécurisé.

---

## Statut du projet

**Phase 1 à 7 complétées** — MVP fonctionnel avec tests.

- ✅ Architecture et documentation
- ✅ Schéma de base de données (22 tables) + RLS + triggers
- ✅ Application web Next.js (toutes les pages)
- ✅ Authentification (login, signup, onboarding)
- ✅ Gestion des chantiers
- ✅ Finances (dépenses, recettes, budgets)
- ✅ Stocks, personnel, tâches
- ✅ Dashboard, alertes, historique, rapports
- ✅ Tests unitaires (Vitest)

---

## Identité visuelle

| Élément | Choix |
|---------|-------|
| Slogan | « Chaque chantier sous contrôle. » (`src/constants/brand.ts`) |
| Logo | Trois colonnes de briques qui montent, brique orange au sommet (`src/components/brand/logo.tsx`, `src/app/icon.svg`) |
| Couleurs | Bleu marine `#11213F` + orange sécurité `#F97316` (définies dans `globals.css`) |
| Polices | Sora (titres) + Inter (texte) |

## Sécurité, mobile et tests

- 🔒 **[SECURITY.md](SECURITY.md)** — protections en place, **checklist Supabase obligatoire**, limites connues.
- 📋 **[docs/implementation/audit-conformite.md](docs/implementation/audit-conformite.md)** — conformité au rapport d'audit (fait / partiel / non fait).
- 📱 Application installable sur iPhone/Android : ouvrir le site → « Ajouter à l'écran d'accueil ».
- ✅ Tests : `npm run test --workspace=apps/web` (unitaires) et `sudo bash supabase/tests/run.sh` (isolation SQL, 156 tests).
- Migrations : appliquer **001 → 008** dans l'ordre. La 008 corrige l'onboarding, l'isolation chef/chantier et l'espace client.

## Stack technique

| Couche | Technologie |
|--------|-------------|
| Frontend Web | Next.js 16 (React, TypeScript, Tailwind CSS 4, shadcn/ui) |
| Frontend Mobile | Flutter (phase ultérieure) |
| Backend / BDD | Supabase (PostgreSQL + Auth + Storage + RLS) |
| Authentification | Email + mot de passe (Supabase Auth) |
| Hébergement | Vercel (web) + Supabase (backend) |
| Tests | Vitest + Testing Library |

---

## Structure du projet

```
BuildTrack/
├── apps/web/                    # Next.js (web responsive)
│   ├── src/app/(auth)/          # Login, signup
│   ├── src/app/(dashboard)/     # Dashboard, projects, finances, stocks, etc.
│   ├── src/components/ui/       # shadcn/ui components
│   ├── src/lib/supabase/        # Supabase clients
│   ├── src/constants/           # Statuts, rôles, design tokens
│   └── src/test/                # Tests
├── packages/shared/             # Code partagé (constants)
├── supabase/migrations/        # 5 migrations SQL
├── supabase/seed/              # Données de démonstration
├── docs/architecture/          # Architecture, data model, RLS
└── .env.example                # Variables d'environnement
```

---

## Démarrage rapide

### Prérequis
- Node.js 18+
- Supabase CLI (`npm i -g supabase`)

### Installation

```bash
cd C:\dev\BuildTrack

# 1. Configurer les variables d'environnement
cp .env.example apps/web/.env.local
# Éditer apps/web/.env.local avec vos clés Supabase

# 2. Lancer Supabase en local
supabase start
supabase db push

# 3. Lancer le frontend
cd apps/web
npm install
npm run dev
# → http://localhost:3000
```

### Commandes

```bash
npm run dev          # Lancer le serveur de dev
npm run build        # Build de production
npm run test         # Lancer les tests
npm run lint         # Linter
```

---

## Pages disponibles

| Route | Description |
|-------|-------------|
| `/` | Page d'accueil |
| `/login` | Connexion |
| `/signup` | Inscription |
| `/onboarding` | Création d'entreprise |
| `/dashboard` | Tableau de bord |
| `/projects` | Liste des chantiers |
| `/projects/new` | Nouveau chantier |
| `/projects/[id]` | Détail chantier (8 onglets) |
| `/finances` | Finances (recettes, dépenses, solde) |
| `/finances/new-expense` | Nouvelle dépense |
| `/stocks` | Matériaux et stocks |
| `/personnel` | Ouvriers et présences |
| `/tasks` | Tâches et travaux |
| `/alerts` | Alertes et notifications |
| `/history` | Journal d'audit |
| `/reports` | Rapports et exports |
| `/settings` | Paramètres |

---

## Credentials de démo (après seed)

| Rôle | Email | Mot de passe |
|------|-------|-------------|
| Patron | patron@buildtrack.cm | Demo1234! |
| Conducteur | conducteur@buildtrack.cm | Demo1234! |
| Comptable | comptable@buildtrack.cm | Demo1234! |
| Magasinier | magasinier@buildtrack.cm | Demo1234! |

---

## Licence

Propriétaire — BuildTrack © 2026