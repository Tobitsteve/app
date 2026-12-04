# Audit Initial — BuildTrack v3

Date : 1er décembre 2026

## 1. État du dépôt

- **Git** : Initialisé (commit initial créé)
- **Lint** : 35 problèmes (22 erreurs, 13 warnings) — ÉCHEC
- **Build** : ✅ Succès
- **Tests** : 5 passants (2 fichiers)

## 2. Divergences frontend ↔ SQL (CRITIQUE)

### 2.1 Statuts de chantier
| Frontend (statuses.ts) | SQL (project_status) | Action |
|------------------------|---------------------|--------|
| brouillon | draft | Aligner → utiliser draft côté SQL, brouillon côté UI (label) |
| actif | active | Aligner |
| en_pause | paused | Aligner |
| termine | completed | Aligner |
| archive | archived | Aligner |

### 2.2 Statuts de membre
| Frontend (code) | SQL (member_status) | Action |
|-----------------|---------------------|--------|
| actif | active | Aligner |
| (absent) | suspended | Ajouter |
| invité | invited | Aligner |
| (absent) | removed | Ajouter |

### 2.3 Statuts de tâche
| Frontend (statuses.ts) | SQL (task_status) | Action |
|------------------------|-------------------|--------|
| a_faire | todo | Aligner |
| en_cours | in_progress | Aligner |
| bloque | blocked | Aligner |
| a_verifier | (absent) | Ajouter "review" ou garder a_verifier |
| termine | done | Aligner |
| (absent) | cancelled | Ajouter |

### 2.4 Priorités de tâche
| Frontend (statuses.ts) | SQL (task_priority) | Action |
|------------------------|---------------------|--------|
| basse | low | Aligner |
| normale | medium | Aligner |
| haute | high | Aligner |
| urgente | urgent | Aligner |

### 2.5 Statuts de présence
| Frontend (statuses.ts) | SQL (attendance_status) | Action |
|------------------------|------------------------|--------|
| present | present | OK |
| absent | absent | OK |
| demi_journee | half_day | Aligner |
| repos | (absent) | Supprimer ou ajouter |
| autre | (absent) | Supprimer ou ajouter |
| (absent) | late | Ajouter |

### 2.6 Statuts d'invitation
| Frontend (statuses.ts) | SQL (invitation_status) | Action |
|------------------------|------------------------|--------|
| en_attente | pending | Aligner |
| acceptee | accepted | Aligner |
| expiree | expired | Aligner |
| annulee | revoked | Aligner |

### 2.7 Dates projet
| Frontend | SQL | Action |
|----------|-----|--------|
| start_date | start_date | OK |
| end_date | planned_end_date | Aligner → utiliser planned_end_date |

### 2.8 Responsable projet
| Frontend | SQL | Action |
|----------|-----|--------|
| (pas de champ) | conducteur_id | Ajouter le champ conducteur_id dans le formulaire |
| (pas de champ) | project_members | Utiliser pour les membres autorisés |

## 3. Routes et protection

### Middleware actuel
Le middleware protège uniquement `/dashboard`. Les routes `/projects`, `/stocks`, `/personnel`, `/tasks`, `/finances`, `/settings`, `/alerts`, `/history`, `/reports` ne sont PAS protégées.

**Action** : Protéger toutes les routes sous `(dashboard)`.

### RLS
Les policies RLS existent mais n'ont pas été auditées pour toutes les tables. Le conducteur (chef) doit être limité aux projets qui lui sont affectés pour TOUTES les tables.

## 4. Contexte organisation
Le code utilise `.single()` pour récupérer l'adhésion de l'utilisateur sans gérer le cas de 0 ou plusieurs adhésions. Cela peut causer des erreurs.

## 5. Statuts SQL vs Frontend — Résumé

La stratégie recommandée est de **garder les valeurs SQL comme source de vérité** et d'ajouter des labels français dans le frontend via un mapping. Cela évite les migrations de données et les incohérences.

## 6. Rôles

### Rôles SQL (org_role)
- patron, admin, conducteur, comptable, magasinier

### Rôles frontend (roles.ts)
- patron, conducteur, comptable, magasinier

**Action** : Ajouter `admin` au frontend. Formaliser la matrice de permissions.

## 7. Recommandations

1. **Aligner les statuts** : Utiliser les valeurs SQL côté frontend, avec des labels français.
2. **Protéger toutes les routes** : Middleware + RLS.
3. **Gérer le contexte multi-org** : Traiter 0, 1 ou N adhésions.
4. **Transactions atomiques** : Utiliser des RPC Supabase pour les opérations multi-tables.
5. **Audit trail complet** : Journaliser toutes les actions sensibles.
6. **Rôles Patron/Chef** : Formaliser la matrice de permissions.
7. **KPI dynamiques** : Remplacer les valeurs codées en dur par des requêtes réelles.