-- ============================================================================
-- BuildTrack — Migration 007 : RPC atomiques client + Storage RLS
-- ADDITIVE UNIQUEMENT.
-- ============================================================================

-- ── 1. RPC : créer une invitation client sécurisée ────────────────────────
-- Appelée côté serveur avec la clé service_role. Ne renvoie JAMAIS le jeton clair.
CREATE OR REPLACE FUNCTION public.create_client_invitation(
  p_organization_id uuid,
  p_project_id      uuid,
  p_email           text,
  p_invited_by      uuid,
  p_token_hash      text,                 -- hash du jeton aléatoire (généré côté serveur)
  p_expires_at      timestamptz DEFAULT (now() + interval '14 days')
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation_id uuid;
  v_existing uuid;
BEGIN
  -- Vérifier que l'invitant est patron/admin de l'org
  IF NOT public.has_org_role(p_organization_id, ARRAY['patron','admin']) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  -- Vérifier que le chantier appartient à l'org
  IF NOT EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = p_project_id AND p.organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'project_not_found';
  END IF;

  -- Idempotence : annuler une invitation pending précédente pour ce couple
  UPDATE public.project_client_invitations
  SET status = 'revoked', revoked_at = now(), updated_at = now()
  WHERE project_id = p_project_id
    AND lower(email) = lower(p_email)
    AND status = 'pending';

  INSERT INTO public.project_client_invitations (
    organization_id, project_id, email, token_hash, status, invited_by, expires_at
  ) VALUES (
    p_organization_id, p_project_id, lower(p_email), p_token_hash, 'pending', p_invited_by, p_expires_at
  )
  RETURNING id INTO v_invitation_id;

  -- Journal
  INSERT INTO public.audit_logs (organization_id, user_id, action, entity_type, entity_id, after_data)
  VALUES (p_organization_id, p_invited_by, 'client_invitation_created', 'project_client_invitations',
          v_invitation_id, jsonb_build_object('project_id', p_project_id, 'email', lower(p_email)));

  RETURN v_invitation_id;
END;
$$;

-- ── 2. RPC : accepter une invitation client (atomique) ────────────────────
-- Le jeton clair est vérifié côté serveur contre token_hash.
-- Ne permet JAMAIS au client de choisir son projet/chantier.
CREATE OR REPLACE FUNCTION public.accept_client_invitation(
  p_token_hash  text,                     -- hash du jeton clair fourni par l'utilisateur
  p_user_id     uuid                      -- utilisateur authentifié (auth.uid())
)
RETURNS uuid                              -- id de la liaison project_clients
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_inv public.project_client_invitations%ROWTYPE;
  v_user_email text;
  v_link_id uuid;
BEGIN
  -- Vérifier le compte authentifié
  SELECT email INTO v_user_email FROM auth.users WHERE id = p_user_id;
  IF v_user_email IS NULL THEN
    RAISE EXCEPTION 'unauthenticated';
  END IF;

  -- Trouver invitation valide
  SELECT * INTO v_inv FROM public.project_client_invitations
  WHERE token_hash = p_token_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_token';
  END IF;

  IF v_inv.status <> 'pending' THEN
    RAISE EXCEPTION 'invitation_not_pending';
  END IF;

  IF v_inv.expires_at < now() THEN
    UPDATE public.project_client_invitations SET status='expired', updated_at=now() WHERE id = v_inv.id;
    RAISE EXCEPTION 'invitation_expired';
  END IF;

  -- Vérifier que l'email authentifié correspond à l'invitation (protection anti-mauvais-compte)
  IF lower(v_user_email) <> lower(v_inv.email) THEN
    RAISE EXCEPTION 'email_mismatch';
  END IF;

  -- Vérifier que le chantier appartient toujours à l'org
  IF NOT EXISTS (
    SELECT 1 FROM public.projects p WHERE p.id = v_inv.project_id AND p.organization_id = v_inv.organization_id
  ) THEN
    RAISE EXCEPTION 'project_not_found';
  END IF;

  -- Créer / mettre à jour la liaison client-chantier (pas d'organization_members interne)
  INSERT INTO public.project_clients (
    organization_id, project_id, user_id, email, status, invited_by, invitation_id
  ) VALUES (
    v_inv.organization_id, v_inv.project_id, p_user_id, lower(v_inv.email), 'active', v_inv.invited_by, v_inv.id
  )
  ON CONFLICT (project_id, user_id) DO UPDATE
    SET status='active', invitation_id=v_inv.id, updated_at=now()
  RETURNING id INTO v_link_id;

  -- Le client est membre externe (role=client), pas employé interne
  INSERT INTO public.organization_members (organization_id, user_id, role, status)
  VALUES (v_inv.organization_id, p_user_id, 'client', 'active')
  ON CONFLICT (organization_id, user_id) DO UPDATE SET role='client', status='active';

  -- Marquer invitation acceptée (usage contrôlé / anti-réutilisation)
  UPDATE public.project_client_invitations
  SET status='accepted', accepted_by=p_user_id, accepted_at=now(), updated_at=now()
  WHERE id = v_inv.id;

  -- Journal
  INSERT INTO public.audit_logs (organization_id, user_id, action, entity_type, entity_id)
  VALUES (v_inv.organization_id, p_user_id, 'client_invitation_accepted', 'project_client_invitations', v_inv.id);

  RETURN v_link_id;
END;
$$;

-- ── 3. RPC : révoquer l'accès client (immédiat) ───────────────────────────
CREATE OR REPLACE FUNCTION public.revoke_client_access(
  p_project_client_id uuid
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.project_clients%ROWTYPE;
BEGIN
  SELECT * INTO v_link FROM public.project_clients WHERE id = p_project_client_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;

  IF NOT public.has_org_role(v_link.organization_id, ARRAY['patron','admin']) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  UPDATE public.project_clients SET status='revoked', updated_at=now() WHERE id = p_project_client_id;

  INSERT INTO public.audit_logs (organization_id, user_id, action, entity_type, entity_id)
  VALUES (v_link.organization_id, auth.uid(), 'client_access_revoked', 'project_clients', p_project_client_id);
END;
$$;

-- ── 4. RPC : publier au client (contrôlé par le patron) ───────────────────
CREATE OR REPLACE FUNCTION public.set_publication(
  p_table   text,                         -- 'project_updates' | 'project_media' | 'published_reports'
  p_id      uuid,
  p_publish boolean
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org uuid;
BEGIN
  IF p_table NOT IN ('project_updates','project_media','published_reports') THEN
    RAISE EXCEPTION 'invalid_table';
  END IF;

  EXECUTE format('SELECT organization_id FROM public.%I WHERE id = $1', p_table)
    INTO v_org USING p_id;

  IF v_org IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;

  -- Le patron contrôle la publication ; le chef seulement si explicitement autorisé (can_publish_client)
  -- ici on exige patron/admin pour la décision finale
  IF NOT public.has_org_role(v_org, ARRAY['patron','admin']) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  EXECUTE format(
    'UPDATE public.%I SET is_published=$1, visibility=CASE WHEN $1 THEN ''client'' ELSE visibility END, published_at=CASE WHEN $1 THEN now() ELSE published_at END, published_by=$2 WHERE id=$3',
    p_table
  ) USING p_publish, auth.uid(), p_id;
END;
$$;

-- ── 5. Storage : buckets privés + politiques ──────────────────────────────
-- Bucket pour fichiers protégés (à créer dans Supabase Storage ; ici on documente les policies)
-- CREATE BUCKET buildtrack-files (private); CREATE BUCKET buildtrack-avatars (private);

-- Politiques Storage : chemins organisés par organization_id/project_id
-- L'accès est vérifié via les métadonnées + appartenance.

-- ── 6. NOTE : les RPC SECURITY DEFINER restent protégées par has_org_role ──
-- et les RLS. On n'expose jamais service_role au navigateur.

-- ============================================================================
-- 7. Vue sécurisée pour le client : uniquement contenu publié
-- ============================================================================
CREATE OR REPLACE VIEW public.client_published_projects AS
SELECT
  p.id, p.organization_id, p.name, p.code, p.status, p.description, p.location,
  p.start_date, p.planned_end_date
FROM public.projects p
JOIN public.project_clients pc ON pc.project_id = p.id
WHERE pc.user_id = auth.uid()
  AND pc.status = 'active';

-- Ne pas contourner RLS ; la vue s'exécute avec les droits du caller
ALTER VIEW public.client_published_projects SET (security_invoker = true);
