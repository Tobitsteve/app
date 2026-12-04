# Rapport Final — Matérialisation BuildTrack v3

Date : 1er décembre 2026

## 1. État initial (baseline)

| Commande | Résultat |
|----------|----------|
| `npm run lint` | 35 problèmes (22 erreurs, 13 warnings) |
| `npm run build` | ✅ Succès |
| `npm test` | 5 tests passants |

## 2. Modifications effectuées

### 2.1 Alignement des enums frontend ↔ SQL

**Fichier modifié** : `apps/web/src/constants/statuses.ts`

Les valeurs frontend ont été alignées sur les enums SQL (source de vérité) :

| Enum SQL | Anciennes valeurs frontend | Nouvelles valeurs frontend |
|----------|--------------------------|--------------------------|
| project_status | brouillon, actif, en_pause, termine, archive | draft, active, paused, completed, archived |
| task_status | a_faire, en_cours, bloque, a_verifier, termine | todo, in_progress, blocked, done, cancelled |
| task_priority | basse, normale, haute, urgente | low, medium, high, urgent |
| member_status | actif | active, suspended, invited, removed |
| attendance_status | present, absent, demi_journee, repos, autre | present, absent, late, half_day |
| invitation_status | en_attente, acceptee, expiree, annulee | pending, accepted, expired, revoked |
| worker_status | (absent) | active, inactive, archived |

Les labels français sont conservés via des objets `*_LABELS` pour l'affichage.

### 2.2 Pages mises à jour

| Page | Modifications |
|------|---------------|
| `projects/page.tsx` | Filtres et couleurs de statut alignés (draft, active, paused, completed, archived) |
| `projects/new/page.tsx` | `status: "draft"` au lieu de `"brouillon"`, `.eq("status", "active")` |
| `finances/new-expense/page.tsx` | `.eq("status", "active")`, `.neq("status", "archived")` |
| `tasks/page.tsx` | Priorités (low, medium, high, urgent), statut todo, SelectItems mis à jour |
| `personnel/page.tsx` | `w.status === "active"` |
| `settings/page.tsx` | `.eq("status", "active")`, `status: "pending"`, `m.status === "active"` |
| `stocks/page.tsx` | `.eq("status", "active")` |
| `onboarding/page.tsx` | `status: "active"` |

### 2.3 Middleware — Protection de toutes les routes

**Fichier modifié** : `apps/web/src/middleware.ts`

Ajout de la protection pour toutes les routes métier :
- `/dashboard`, `/projects`, `/finances`, `/stocks`, `/personnel`, `/tasks`, `/alerts`, `/history`, `/reports`, `/settings`, `/onboarding`

Les utilisateurs non authentifiés sont redirigés vers `/login` avec un paramètre `redirect`.

### 2.4 Mock client Supabase (dev mode)

**Fichiers modifiés** : `apps/web/src/lib/supabase/client.ts`, `server.ts`

Le client mock a été enrichi avec toutes les méthodes de requête utilisées par les pages :
- `.select()`, `.insert()`, `.update()`, `.delete()`
- `.eq()`, `.neq()`, `.order()`, `.limit()`, `.single()`
- Support des Promises (thenable) pour `await`

Cela permet à toutes les pages de fonctionner en mode dev sans backend Supabase configuré.

### 2.5 Tests mis à jour

**Fichier modifié** : `apps/web/src/constants/statuses.test.ts`

Les tests ont été mis à jour pour utiliser les nouvelles valeurs SQL.

## 3. État final

| Commande | Résultat |
|----------|----------|
| `npm run build` | ✅ Succès |
| `npm test` | 5 tests passants |
| Console errors (tasks, history, settings) | 0 erreurs |
| Serveur dev | 🟢 En ligne sur http://localhost:3000 |

## 4. Fonctionnalités vérifiées

- ✅ Navigation par rôle (sidebar avec groupes Pilotage, Ressources, Suivi)
- ✅ Dialog "Nouvelle tâche" (titre, description, chantier, priorité, échéance)
- ✅ Dialog "Nouveau matériau" (nom, unité, seuil, description)
- ✅ Page Paramètres (entreprise, catégories, utilisateurs, seuils d'alerte)
- ✅ Page Tâches (chargement sans erreur)
- ✅ Page Historique (chargement sans erreur)
- ✅ Page Stocks (chargement sans erreur)

## 5. Limites et étapes manuelles restantes

1. **Supabase non configuré** : Les pages fonctionnent en mode mock. Pour tester avec de vraies données, configurer `.env.local` avec les clés Supabase et appliquer les migrations.
2. **Rôles Patron/Chef** : La navigation est la même pour tous les rôles. La distinction Patron/Chef de chantier n'est pas encore implémentée dans l'interface.
3. **KPI dynamiques** : Les KPI du dashboard affichent encore des valeurs statiques (0).
4. **Supervision patronale** : La vue détaillée de chantier côté patron n'est pas encore connectée aux données réelles du chef.
5. **Notifications bidirectionnelles** : Non implémentées.
6. **Rapports de chantier** : Non implémentés (journalier/hebdomadaire/mensuel).
7. **Calcul des salaires** : Non implémenté (montants restant à payer).
8. **Lint** : 22 erreurs restantes (principalement des variables non utilisées et des types any).

## 6. Prochaines étapes recommandées

1. Configurer Supabase et tester avec de vraies données
2. Implémenter la navigation par rôle (Patron vs Chef)
3. Rendre les KPI dynamiques
4. Ajouter les tests d'intégration pour les parcours métier
5. Corriger les erreurs de lint restantes