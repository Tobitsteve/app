# Politiques RLS — BuildTrack

## Principe

Row Level Security (RLS) est activé sur **toutes** les tables contenant des données d'entreprise. L'isolation est garantie au niveau de la base de données, pas seulement dans le frontend.

## Fonctions helper (SECURITY DEFINER)

```sql
-- Vérifie si l'utilisateur est membre actif d'une organisation
CREATE OR REPLACE FUNCTION is_org_member(org_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM organization_members
    WHERE organization_id = org_id
      AND user_id = auth.uid()
      AND status = 'actif'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Récupère le rôle de l'utilisateur dans une organisation
CREATE OR REPLACE FUNCTION get_user_role(org_id UUID)
RETURNS TEXT AS $$
  SELECT role FROM organization_members
  WHERE organization_id = org_id
    AND user_id = auth.uid()
    AND status = 'actif'
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Vérifie si l'utilisateur a accès à un chantier
CREATE OR REPLACE FUNCTION has_project_access(proj_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM project_members pm
    JOIN organization_members om ON om.organization_id = (
      SELECT organization_id FROM projects WHERE id = proj_id
    )
    WHERE pm.project_id = proj_id
      AND pm.user_id = auth.uid()
      AND om.user_id = auth.uid()
      AND om.status = 'actif'
  ) OR EXISTS (
    -- Patron/Admin a accès à tous les chantiers de son org
    SELECT 1 FROM projects p
    JOIN organization_members om ON om.organization_id = p.organization_id
    WHERE p.id = proj_id
      AND om.user_id = auth.uid()
      AND om.role = 'patron'
      AND om.status = 'actif'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Vérifie si l'utilisateur est patron de l'organisation
CREATE OR REPLACE FUNCTION is_org_patron(org_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM organization_members
    WHERE organization_id = org_id
      AND user_id = auth.uid()
      AND role = 'patron'
      AND status = 'actif'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;
```

## Politiques par table

### organizations
- **SELECT** : membre actif de l'org
- **INSERT** : tout utilisateur authentifié (création d'entreprise)
- **UPDATE** : patron uniquement
- **DELETE** : interdit (archivage)

### organization_members
- **SELECT** : membre actif de l'org
- **INSERT** : patron uniquement (invitation)
- **UPDATE** : patron uniquement (changement de rôle/statut)
- **DELETE** : patron uniquement

### projects
- **SELECT** : membre actif de l'org + (patron OU affecté au chantier)
- **INSERT** : patron uniquement
- **UPDATE** : patron OU conducteur affecté (selon permissions)
- **DELETE** : interdit (archivage)

### financial_transactions
- **SELECT** : membre actif de l'org + accès au chantier
- **INSERT** : patron OU conducteur autorisé (selon permissions)
- **UPDATE** : patron (approbation/rejet) OU auteur (si brouillon)
- **DELETE** : interdit (annulation via contrepassation)

### stock_movements
- **SELECT** : membre actif de l'org + accès au chantier
- **INSERT** : patron, conducteur, magasinier (selon permissions)
- **UPDATE** : patron uniquement (validation)
- **DELETE** : interdit

### tasks
- **SELECT** : membre actif de l'org + accès au chantier
- **INSERT** : patron OU conducteur affecté
- **UPDATE** : patron OU conducteur affecté (selon permissions)
- **DELETE** : patron uniquement

### audit_logs
- **SELECT** : patron uniquement (ou selon permissions)
- **INSERT** : système uniquement (via triggers, SECURITY DEFINER)
- **UPDATE** : interdit
- **DELETE** : interdit

### files
- **SELECT** : membre actif de l'org + accès au chantier
- **INSERT** : membre actif avec permission d'écriture
- **UPDATE** : auteur OU patron
- **DELETE** : patron uniquement (archivage)

## Tests d'isolation requis

1. Utilisateur A (Org 1) ne peut pas lire les données de Org 2
2. Conducteur ne peut pas lire les chantiers non affectés
3. Conducteur ne peut pas approuver une dépense (même via API directe)
4. Dépense en attente n'est pas dans les totaux officiels
5. Dépense approuvée ne peut pas être supprimée
6. Stock négatif bloqué sauf rôle autorisé
7. Audit logs non modifiables/supprimables

## Notes de sécurité

- La clé `anon` est utilisée côté frontend (RLS s'applique)
- La clé `service_role` n'est JAMAIS exposée au frontend
- Les Edge Functions utilisent `service_role` avec validation manuelle des permissions
- Toutes les actions sensibles sont journalisées dans audit_logs
- Les fichiers sont dans des buckets privés avec URLs signées (durée max 1h)