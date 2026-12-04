-- ============================================================================
-- BuildTrack — Migration 006 : Rôle CLIENT + espace client + suggestions
-- ADDITIVE UNIQUEMENT. Ne supprime rien, ne modifie aucune migration existante.
-- ============================================================================

-- ── 1. Rôle client ─────────────────────────────────────────────────────────
-- Ajouter 'client' à l'enum org_role existant (non destructif)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum
    WHERE enumtypid = 'public.org_role'::regtype
      AND enumlabel = 'client'
  ) THEN
    ALTER TYPE public.org_role ADD VALUE 'client';
  END IF;
END
$$;

-- ── 2. Relation client ↔ chantier (table dédiée, séparée des employés) ────
CREATE TABLE IF NOT EXISTS public.project_clients (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id      uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id         uuid REFERENCES public.profiles(id) ON DELETE SET NULL, -- nullable avant acceptation
  email           text,
  display_name    text,
  status          text NOT NULL DEFAULT 'invited'
                  CHECK (status IN ('invited','active','suspended','revoked')),
  -- Permissions explicites (le patron contrôle la politique)
  can_view_published     boolean NOT NULL DEFAULT true,
  can_view_progress      boolean NOT NULL DEFAULT true,
  can_view_media         boolean NOT NULL DEFAULT true,
  can_view_reports       boolean NOT NULL DEFAULT true,
  can_send_suggestions   boolean NOT NULL DEFAULT true,
  invited_by    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  invitation_id uuid, -- FK optionnelle vers project_client_invitations
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id),
  UNIQUE (project_id, email)
);

CREATE INDEX IF NOT EXISTS idx_project_clients_org   ON public.project_clients(organization_id);
CREATE INDEX IF NOT EXISTS idx_project_clients_proj  ON public.project_clients(project_id);
CREATE INDEX IF NOT EXISTS idx_project_clients_user  ON public.project_clients(user_id);
CREATE INDEX IF NOT EXISTS idx_project_clients_email ON public.project_clients(email);

-- ── 3. Invitations client sécurisées ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.project_client_invitations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id      uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  email           text NOT NULL,
  -- Jeton : on ne stocke QUE le hash, jamais le secret réutilisable en clair
  token_hash      text NOT NULL UNIQUE,
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','accepted','expired','revoked')),
  invited_by      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  accepted_by     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  accepted_at     timestamptz,
  expires_at      timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pci_org     ON public.project_client_invitations(organization_id);
CREATE INDEX IF NOT EXISTS idx_pci_proj    ON public.project_client_invitations(project_id);
CREATE INDEX IF NOT EXISTS idx_pci_email   ON public.project_client_invitations(email);
CREATE INDEX IF NOT EXISTS idx_pci_status  ON public.project_client_invitations(status);

-- FK retardée de project_clients vers invitations
ALTER TABLE public.project_clients
  ADD CONSTRAINT fk_project_clients_invitation
  FOREIGN KEY (invitation_id) REFERENCES public.project_client_invitations(id) ON DELETE SET NULL;

-- ── 4. Publication contrôlée vers le client ────────────────────────────────
-- Mises à jour / jalons publiés
CREATE TABLE IF NOT EXISTS public.project_updates (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id      uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  author_id       uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title           text,
  content         text,
  milestone       text,                 -- nom du jalon (facultatif)
  progress        int CHECK (progress >= 0 AND progress <= 100),
  is_published    boolean NOT NULL DEFAULT false,  -- le patron contrôle
  visibility      text NOT NULL DEFAULT 'internal'
                  CHECK (visibility IN ('internal','client')),
  published_at    timestamptz,
  published_by    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_updates_org       ON public.project_updates(organization_id);
CREATE INDEX IF NOT EXISTS idx_project_updates_proj      ON public.project_updates(project_id);
CREATE INDEX IF NOT EXISTS idx_project_updates_published ON public.project_updates(project_id, is_published, visibility);

-- Médias publiés (photos/vidéos) — séparé des pièces privées
CREATE TABLE IF NOT EXISTS public.project_media (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id      uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  uploaded_by     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  file_path       text NOT NULL,        -- chemin Supabase Storage (bucket privé)
  file_name       text,
  media_type      text NOT NULL DEFAULT 'photo' CHECK (media_type IN ('photo','video','document')),
  caption         text,
  is_published    boolean NOT NULL DEFAULT false,
  visibility      text NOT NULL DEFAULT 'internal' CHECK (visibility IN ('internal','client')),
  published_at    timestamptz,
  published_by    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_media_org       ON public.project_media(organization_id);
CREATE INDEX IF NOT EXISTS idx_project_media_proj      ON public.project_media(project_id);
CREATE INDEX IF NOT EXISTS idx_project_media_published ON public.project_media(project_id, is_published, visibility);

-- Rapports publiés au client — séparé des rapports internes
CREATE TABLE IF NOT EXISTS public.published_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id      uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title           text NOT NULL,
  content         text,
  file_path       text,                 -- facultatif : rapport PDF dans Storage
  period_start    date,
  period_end      date,
  is_published    boolean NOT NULL DEFAULT false,
  published_at    timestamptz,
  published_by    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_published_reports_org  ON public.published_reports(organization_id);
CREATE INDEX IF NOT EXISTS idx_published_reports_proj ON public.published_reports(project_id);
CREATE INDEX IF NOT EXISTS idx_published_reports_pub  ON public.published_reports(project_id, is_published);

-- Notifications destinées au client (séparées des notifications internes)
CREATE TABLE IF NOT EXISTS public.client_notifications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id      uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  recipient_id    uuid REFERENCES public.profiles(id) ON DELETE CASCADE, -- le client
  type            text NOT NULL DEFAULT 'info',
  title           text,
  content         text,
  link            text,
  is_read         boolean NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_client_notifications_org  ON public.client_notifications(organization_id);
CREATE INDEX IF NOT EXISTS idx_client_notifications_proj ON public.client_notifications(project_id);
CREATE INDEX IF NOT EXISTS idx_client_notifications_recipient ON public.client_notifications(recipient_id);

-- ── 5. Suggestions / observations / avis client ────────────────────────────
CREATE TABLE IF NOT EXISTS public.client_suggestions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id      uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  author_id       uuid REFERENCES public.profiles(id) ON DELETE SET NULL, -- le client
  type            text NOT NULL DEFAULT 'suggestion'
                  CHECK (type IN ('suggestion','observation','question','avis')),
  category        text,                 -- ex: design, delais, materiaux, qualite
  title           text NOT NULL,
  content         text,
  attachment_path text,                 -- pièce jointe autorisée (Storage)
  -- Cycle de traitement
  status          text NOT NULL DEFAULT 'soumise'
                  CHECK (status IN (
                    'soumise',
                    'en_examen',
                    'reponse_chef',
                    'transmise_patron',
                    'acceptee',
                    'refusee',
                    'etude_complementaire',
                    'cloturee'
                  )),
  -- Réponse / décision
  response_by_chef     text,
  response_chef_author uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  response_chef_at     timestamptz,
  decision_patron      text,            -- acceptee / refusee / etude_complementaire
  decision_motif       text,
  decision_by          uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  decision_at          timestamptz,
  response_to_client   text,            -- réponse visible au client
  -- Notes internes (jamais visibles au client)
  internal_notes       text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_client_suggestions_org  ON public.client_suggestions(organization_id);
CREATE INDEX IF NOT EXISTS idx_client_suggestions_proj ON public.client_suggestions(project_id);
CREATE INDEX IF NOT EXISTS idx_client_suggestions_author ON public.client_suggestions(author_id);
CREATE INDEX IF NOT EXISTS idx_client_suggestions_status ON public.client_suggestions(status);

-- Journal d'audit des suggestions (changements de statut, réponses, décisions)
CREATE TABLE IF NOT EXISTS public.client_suggestion_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  suggestion_id   uuid NOT NULL REFERENCES public.client_suggestions(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_id        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action          text NOT NULL,        -- created, status_changed, response_chef, transmise_patron, decision, response_to_client, attachment_added
  from_status     text,
  to_status       text,
  note            text,                 -- note visible au client si pertinent
  internal_note   text,                 -- note interne
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_suggestion_events_sug ON public.client_suggestion_events(suggestion_id);
CREATE INDEX IF NOT EXISTS idx_suggestion_events_org ON public.client_suggestion_events(organization_id);

-- ── 6. updated_at triggers sur nouvelles tables ────────────────────────────
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'project_clients','project_client_invitations','project_updates',
    'project_media','published_reports','client_suggestions'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS set_updated_at ON public.%I; CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END
$$;

-- ── 7. RLS sur toutes les nouvelles tables ─────────────────────────────────
ALTER TABLE public.project_clients              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_client_invitations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_updates              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_media                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.published_reports            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_notifications         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_suggestions           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_suggestion_events     ENABLE ROW LEVEL SECURITY;

-- Helper : l'utilisateur courant est client du chantier ?
CREATE OR REPLACE FUNCTION public.is_project_client(proj_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.project_clients pc
    WHERE pc.project_id = proj_id
      AND pc.user_id = auth.uid()
      AND pc.status = 'active'
  );
$$;

-- Helper : l'utilisateur courant est-il un rôle interne (non-client) ?
CREATE OR REPLACE FUNCTION public.is_internal_member(org_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members om
    WHERE om.organization_id = org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND om.role <> 'client'
      AND om.deleted_at IS NULL
  );
$$;

-- ── project_clients : patron gère ; client voit sa propre liaison ──────────
DROP POLICY IF EXISTS pc_select ON public.project_clients;
CREATE POLICY pc_select ON public.project_clients FOR SELECT USING (
  (public.is_internal_member(organization_id)) OR (user_id = auth.uid())
);
DROP POLICY IF EXISTS pc_insert ON public.project_clients;
CREATE POLICY pc_insert ON public.project_clients FOR INSERT WITH CHECK (
  public.has_org_role(organization_id, ARRAY['patron','admin'])
);
DROP POLICY IF EXISTS pc_update ON public.project_clients;
CREATE POLICY pc_update ON public.project_clients FOR UPDATE USING (
  public.has_org_role(organization_id, ARRAY['patron','admin'])
);
DROP POLICY IF EXISTS pc_delete ON public.project_clients;
CREATE POLICY pc_delete ON public.project_clients FOR DELETE USING (
  public.has_org_role(organization_id, ARRAY['patron','admin'])
);

-- ── project_client_invitations : patron seul ───────────────────────────────
DROP POLICY IF EXISTS pci_select ON public.project_client_invitations;
CREATE POLICY pci_select ON public.project_client_invitations FOR SELECT USING (
  public.has_org_role(organization_id, ARRAY['patron','admin'])
);
DROP POLICY IF EXISTS pci_write ON public.project_client_invitations;
CREATE POLICY pci_write ON public.project_client_invitations FOR ALL USING (
  public.has_org_role(organization_id, ARRAY['patron','admin'])
) WITH CHECK (
  public.has_org_role(organization_id, ARRAY['patron','admin'])
);

-- ── project_updates : internes tout ; client voit publié+client ────────────
DROP POLICY IF EXISTS pu_select_internal ON public.project_updates;
CREATE POLICY pu_select_internal ON public.project_updates FOR SELECT USING (
  public.is_internal_member(organization_id)
);
DROP POLICY IF EXISTS pu_select_client ON public.project_updates;
CREATE POLICY pu_select_client ON public.project_updates FOR SELECT USING (
  public.is_project_client(project_id)
  AND is_published = true
  AND visibility = 'client'
);
DROP POLICY IF EXISTS pu_write ON public.project_updates;
CREATE POLICY pu_write ON public.project_updates FOR ALL USING (
  public.is_internal_member(organization_id)
) WITH CHECK (
  public.is_internal_member(organization_id)
);

-- ── project_media ──────────────────────────────────────────────────────────
DROP POLICY IF EXISTS pm_select_internal ON public.project_media;
CREATE POLICY pm_select_internal ON public.project_media FOR SELECT USING (
  public.is_internal_member(organization_id)
);
DROP POLICY IF EXISTS pm_select_client ON public.project_media;
CREATE POLICY pm_select_client ON public.project_media FOR SELECT USING (
  public.is_project_client(project_id)
  AND is_published = true
  AND visibility = 'client'
);
DROP POLICY IF EXISTS pm_write ON public.project_media;
CREATE POLICY pm_write ON public.project_media FOR ALL USING (
  public.is_internal_member(organization_id)
) WITH CHECK (
  public.is_internal_member(organization_id)
);

-- ── published_reports ──────────────────────────────────────────────────────
DROP POLICY IF EXISTS pr_select_internal ON public.published_reports;
CREATE POLICY pr_select_internal ON public.published_reports FOR SELECT USING (
  public.is_internal_member(organization_id)
);
DROP POLICY IF EXISTS pr_select_client ON public.published_reports;
CREATE POLICY pr_select_client ON public.published_reports FOR SELECT USING (
  public.is_project_client(project_id) AND is_published = true
);
DROP POLICY IF EXISTS pr_write ON public.published_reports;
CREATE POLICY pr_write ON public.published_reports FOR ALL USING (
  public.is_internal_member(organization_id)
) WITH CHECK (
  public.is_internal_member(organization_id)
);

-- ── client_notifications : destinataire ou internes ────────────────────────
DROP POLICY IF EXISTS cn_select ON public.client_notifications;
CREATE POLICY cn_select ON public.client_notifications FOR SELECT USING (
  (recipient_id = auth.uid()) OR public.is_internal_member(organization_id)
);
DROP POLICY IF EXISTS cn_update ON public.client_notifications;
CREATE POLICY cn_update ON public.client_notifications FOR UPDATE USING (
  recipient_id = auth.uid()
);
DROP POLICY IF EXISTS cn_insert ON public.client_notifications;
CREATE POLICY cn_insert ON public.client_notifications FOR INSERT WITH CHECK (
  public.is_internal_member(organization_id)
);

-- ── client_suggestions ─────────────────────────────────────────────────────
-- Le client crée sur un chantier qui lui est associé
DROP POLICY IF EXISTS cs_insert ON public.client_suggestions;
CREATE POLICY cs_insert ON public.client_suggestions FOR INSERT WITH CHECK (
  (author_id = auth.uid() AND public.is_project_client(project_id))
  OR public.is_internal_member(organization_id)
);
-- Le client voit ses propres suggestions ; internes voient tout de l'org
DROP POLICY IF EXISTS cs_select ON public.client_suggestions;
CREATE POLICY cs_select ON public.client_suggestions FOR SELECT USING (
  (author_id = auth.uid())
  OR public.is_internal_member(organization_id)
);
-- Seuls les internes peuvent mettre à jour (statut, réponse, décision, notes internes)
-- Le client ne peut PAS approuver ses propres demandes ni modifier le chantier
DROP POLICY IF EXISTS cs_update ON public.client_suggestions;
CREATE POLICY cs_update ON public.client_suggestions FOR UPDATE USING (
  public.is_internal_member(organization_id)
) WITH CHECK (
  public.is_internal_member(organization_id)
);
DROP POLICY IF EXISTS cs_delete ON public.client_suggestions;
CREATE POLICY cs_delete ON public.client_suggestions FOR DELETE USING (
  public.has_org_role(organization_id, ARRAY['patron','admin'])
);

-- ── client_suggestion_events : internes écrivent ; client lit notes visibles
DROP POLICY IF EXISTS cse_select ON public.client_suggestion_events;
CREATE POLICY cse_select ON public.client_suggestion_events FOR SELECT USING (
  public.is_internal_member(organization_id)
  OR EXISTS (
    SELECT 1 FROM public.client_suggestions s
    WHERE s.id = suggestion_id AND s.author_id = auth.uid()
  )
);
DROP POLICY IF EXISTS cse_insert ON public.client_suggestion_events;
CREATE POLICY cse_insert ON public.client_suggestion_events FOR INSERT WITH CHECK (
  public.is_internal_member(organization_id)
);

-- ============================================================================
-- 8. Garantie : une suggestion client NE modifie JAMAIS le chantier
-- (sécurité appliquée côté base : le client n'a pas de droit UPDATE sur projects)
-- La validation patronale reste explicite dans l'application.
-- ============================================================================
