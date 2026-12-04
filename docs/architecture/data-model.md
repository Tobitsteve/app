# Modèle de données — BuildTrack

## Conventions

- **Identifiants** : UUID v4 pour toutes les clés primaires
- **Timestamps** : `created_at` et `updated_at` (UTC) sur toutes les tables modifiables
- **Traçabilité** : `created_by` (UUID → profiles) lorsque pertinent
- **Multi-tenant** : `organization_id` (UUID → organizations) sur toutes les tables métier
- **Montants** : `NUMERIC(15,2)` pour l'argent, `NUMERIC(15,4)` pour les quantités
- **Soft delete** : `archived_at` (timestamp) plutôt que suppression physique
- **Idempotence** : `idempotency_key` (text, unique) sur les opérations critiques

## Entités principales

### profiles
Lié à `auth.users` (Supabase Auth). Informations utilisateur.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK, FK auth.users) | Identifiant utilisateur |
| full_name | text | Nom complet |
| phone | text | Téléphone (optionnel) |
| avatar_url | text | URL avatar |
| created_at | timestamptz | Date de création |
| updated_at | timestamptz | Date de mise à jour |

### organizations
Entreprise cliente.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | Identifiant entreprise |
| name | text | Nom commercial |
| country | text | Pays (défaut: CM) |
| currency | text | Devise (défaut: XAF) |
| timezone | text | Fuseau horaire (défaut: Africa/Douala) |
| phone | text | Téléphone |
| email | text | Email |
| address | text | Adresse |
| logo_url | text | Logo |
| settings | jsonb | Paramètres (seuils, catégories, etc.) |
| archived_at | timestamptz | Archivage |
| created_at | timestamptz | Date de création |
| updated_at | timestamptz | Date de mise à jour |

### organization_members
Lien utilisateur ↔ entreprise avec rôle.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | Entreprise |
| user_id | UUID (FK profiles) | Utilisateur |
| role | text | patron, conducteur, comptable, magasinier |
| status | text | actif, invité, suspendu |
| permissions | jsonb | Permissions personnalisées |
| invited_by | UUID (FK profiles) | Invité par |
| joined_at | timestamptz | Date d'adhésion |
| created_at | timestamptz | |

### projects
Chantiers.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | Entreprise |
| code | text | Code interne (ex: CH-001) |
| name | text | Nom du chantier |
| client_name | text | Nom du client |
| description | text | Description |
| location | text | Adresse/localisation |
| status | text | brouillon, actif, en_pause, termine, archive |
| start_date | date | Date de début |
| end_date | date | Date de fin prévue |
| actual_end_date | date | Date de fin réelle |
| responsible_id | UUID (FK profiles) | Responsable |
| archived_at | timestamptz | |
| created_by | UUID (FK profiles) | |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### project_members
Lien utilisateur ↔ chantier.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| project_id | UUID (FK) | Chantier |
| user_id | UUID (FK profiles) | Utilisateur |
| role | text | Rôle sur le chantier |
| permissions | jsonb | Permissions chantier |
| created_at | timestamptz | |

### budget_categories
Catégories de budget (niveau entreprise).

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| name | text | Nom (matériaux, main-d'œuvre, etc.) |
| display_order | int | Ordre d'affichage |
| is_active | boolean | Actif |
| created_at | timestamptz | |

### project_budgets
Budgets par chantier et catégorie.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| project_id | UUID (FK) | |
| category_id | UUID (FK budget_categories) | |
| amount | NUMERIC(15,2) | Montant prévu |
| version | int | Version du budget |
| effective_date | date | Date d'effet |
| created_by | UUID (FK profiles) | |
| created_at | timestamptz | |

### financial_transactions
Recettes et dépenses.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| project_id | UUID (FK) | |
| type | text | recette, depense |
| amount | NUMERIC(15,2) | Montant |
| currency | text | Devise |
| category_id | UUID (FK budget_categories) | |
| transaction_date | date | Date de l'opération |
| description | text | Motif/description |
| supplier_id | UUID (FK suppliers) | Fournisseur/bénéficiaire |
| payment_method | text | espèces, virement, mobile_money, chèque |
| reference | text | Référence externe |
| status | text | brouillon, soumis, approuve, rejete, paye |
| submitted_by | UUID (FK profiles) | |
| approved_by | UUID (FK profiles) | |
| approved_at | timestamptz | |
| rejection_reason | text | Motif de rejet |
| cancellation_reason | text | Motif d'annulation |
| cancelled_by | UUID (FK profiles) | |
| cancelled_at | timestamptz | |
| idempotency_key | text (unique) | Clé d'idempotence |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### transaction_attachments
Pièces jointes aux transactions.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| transaction_id | UUID (FK) | |
| file_path | text | Chemin dans Supabase Storage |
| file_name | text | Nom du fichier |
| file_type | text | Type MIME |
| file_size | bigint | Taille en octets |
| uploaded_by | UUID (FK profiles) | |
| created_at | timestamptz | |

### suppliers
Fournisseurs.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| name | text | Nom |
| phone | text | Téléphone |
| email | text | Email |
| address | text | Adresse |
| notes | text | Notes |
| is_active | boolean | Actif |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### materials
Catalogue de matériaux.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| name | text | Nom |
| unit | text | Unité (sac, tonne, m³, kg, litre, pièce, rouleau) |
| description | text | Description |
| min_threshold | NUMERIC(15,4) | Seuil d'alerte |
| is_active | boolean | Actif |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### stock_movements
Mouvements de stock.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| project_id | UUID (FK) | Chantier |
| material_id | UUID (FK materials) | Matériau |
| type | text | entree, sortie, transfert, ajustement |
| quantity | NUMERIC(15,4) | Quantité |
| unit_cost | NUMERIC(15,2) | Coût unitaire |
| total_cost | NUMERIC(15,2) | Coût total |
| from_project_id | UUID (FK projects) | Chantier source (transfert) |
| to_project_id | UUID (FK projects) | Chantier destination (transfert) |
| supplier_id | UUID (FK suppliers) | Fournisseur (réception) |
| reason | text | Motif |
| reference | text | Référence (bon de livraison, etc.) |
| status | text | brouillon, valide, annule |
| validated_by | UUID (FK profiles) | |
| validated_at | timestamptz | |
| created_by | UUID (FK profiles) | |
| created_at | timestamptz | |
| idempotency_key | text (unique) | |

### workers
Ouvriers.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| full_name | text | Nom complet |
| phone | text | Téléphone |
| trade | text | Métier (maçon, ferrailleur, etc.) |
| payment_mode | text | journalier, forfait, mensuel |
| daily_rate | NUMERIC(15,2) | Tarif journalier |
| monthly_rate | NUMERIC(15,2) | Tarif mensuel |
| status | text | actif, inactif |
| notes | text | Notes |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### worker_assignments
Affectation ouvrier ↔ chantier.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| worker_id | UUID (FK) | |
| project_id | UUID (FK) | |
| role_on_site | text | Fonction sur le chantier |
| start_date | date | Date de début |
| end_date | date | Date de fin |
| created_at | timestamptz | |

### attendance_records
Présences.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| worker_id | UUID (FK) | |
| project_id | UUID (FK) | |
| attendance_date | date | Date |
| status | text | present, absent, demi_journee, repos, autre |
| hours_worked | NUMERIC(5,2) | Heures travaillées |
| overtime_hours | NUMERIC(5,2) | Heures supplémentaires |
| advance_amount | NUMERIC(15,2) | Avance versée |
| notes | text | Notes |
| recorded_by | UUID (FK profiles) | |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### worker_payments
Paiements de rémunération.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| worker_id | UUID (FK) | |
| project_id | UUID (FK) | |
| amount | NUMERIC(15,2) | Montant |
| payment_date | date | Date de paiement |
| payment_method | text | Mode de paiement |
| reference | text | Référence |
| period_start | date | Début de période |
| period_end | date | Fin de période |
| status | text | paye, en_attente |
| recorded_by | UUID (FK profiles) | |
| created_at | timestamptz | |

### tasks
Tâches et travaux.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| project_id | UUID (FK) | |
| organization_id | UUID (FK) | |
| title | text | Titre |
| description | text | Description |
| phase | text | Phase/lot de travaux |
| assigned_to | UUID (FK profiles) | Responsable |
| priority | text | basse, normale, haute, urgente |
| status | text | a_faire, en_cours, bloque, a_verifier, termine |
| progress | int (0-100) | Avancement en % |
| weight | NUMERIC(5,2) | Poids pour calcul global |
| start_date | date | Date de début |
| due_date | date | Échéance |
| completed_at | timestamptz | Date de complétion |
| blocked_reason | text | Motif de blocage |
| created_by | UUID (FK profiles) | |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### task_updates
Historique des mises à jour de tâche.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| task_id | UUID (FK) | |
| progress | int | Avancement |
| comment | text | Commentaire |
| status | text | Nouveau statut |
| author_id | UUID (FK profiles) | |
| created_at | timestamptz | |

### files
Fichiers et pièces jointes.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| project_id | UUID (FK) | |
| file_path | text | Chemin dans Supabase Storage |
| file_name | text | Nom original |
| file_type | text | Type MIME |
| file_size | bigint | Taille |
| category | text | devis, contrat, recu, facture, bon_livraison, photo, compte_rendu, autre |
| uploaded_by | UUID (FK profiles) | |
| created_at | timestamptz | |

### notifications
Notifications in-app.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| user_id | UUID (FK profiles) | Destinataire |
| type | text | retard_tache, echeance_proche, depassement_budget, stock_faible, depense_a_approuver, tache_bloquee, info |
| title | text | Titre |
| content | text | Contenu |
| link | text | Lien vers l'objet |
| is_read | boolean | Lu |
| created_at | timestamptz | |

### audit_logs
Journal d'audit.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| user_id | UUID (FK profiles) | |
| action | text | create, update, delete, approve, reject, cancel, export, login, etc. |
| entity_type | text | Type d'entité (project, transaction, etc.) |
| entity_id | UUID | ID de l'entité |
| project_id | UUID (FK) | Chantier (optionnel) |
| before_data | jsonb | Données avant |
| after_data | jsonb | Données après |
| reason | text | Motif |
| ip_address | text | IP (non sensible) |
| user_agent | text | User agent |
| created_at | timestamptz | |

### invitations
Invitations à rejoindre une entreprise.

| Champ | Type | Description |
|-------|------|-------------|
| id | UUID (PK) | |
| organization_id | UUID (FK) | |
| email | text | Email invité |
| phone | text | Téléphone invité |
| role | text | Rôle attribué |
| token_hash | text | Hash du jeton |
| expires_at | timestamptz | Expiration |
| status | text | en_attente, acceptee, expiree, annulee |
| invited_by | UUID (FK profiles) | |
| accepted_by | UUID (FK profiles) | |
| accepted_at | timestamptz | |
| created_at | timestamptz | |

## Relations clés

```
organizations 1──N organization_members N──1 profiles
organizations 1──N projects
projects 1──N project_members N──1 profiles
projects 1──N financial_transactions
projects 1──N stock_movements
projects 1──N tasks
projects 1──N files
projects 1──N attendance_records
workers 1──N worker_assignments N──1 projects
workers 1──N attendance_records
workers 1──N worker_payments
tasks 1──N task_updates
financial_transactions 1──N transaction_attachments
materials 1──N stock_movements
suppliers 1──N financial_transactions (via supplier_id)
budget_categories 1──N project_budgets
budget_categories 1──N financial_transactions
```

## Index recommandés

- `organization_id` sur toutes les tables métier
- `project_id` sur les tables liées aux chantiers
- `status` sur financial_transactions, tasks, projects, stock_movements
- `transaction_date`, `attendance_date` pour les filtres par période
- `created_at` pour le tri chronologique
- `user_id` sur organization_members, project_members
- Full-text search sur les noms de matériaux, fournisseurs, chantiers