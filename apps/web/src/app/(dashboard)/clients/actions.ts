"use server";

import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Envoi réel via Resend (REST). Sans RESEND_API_KEY + EMAIL_FROM : on ne prétend JAMAIS avoir envoyé.
async function sendInvitationEmail(opts: {
  to: string; projectName: string; organizationName: string; acceptUrl: string;
}): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) return { ok: false, error: "envoi d'e-mail non configuré (RESEND_API_KEY / EMAIL_FROM)" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [opts.to],
        subject: `${opts.organizationName} vous invite à suivre le chantier « ${opts.projectName} »`,
        html: `<p>Bonjour,</p><p><strong>${escapeHtml(opts.organizationName)}</strong> vous invite à suivre l'avancement du chantier <strong>${escapeHtml(opts.projectName)}</strong> sur BuildTrack.</p><p><a href="${opts.acceptUrl}">Accepter l'invitation</a></p><p>Ce lien est personnel, valable 14 jours et ne fonctionne qu'avec cette adresse e-mail.</p>`,
      }),
    });
    return res.ok ? { ok: true } : { ok: false, error: `fournisseur e-mail (code ${res.status})` };
  } catch {
    return { ok: false, error: "fournisseur e-mail injoignable" };
  }
}

function appUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_APP_URL;
  if (url) return url.replace(/\/$/, "");
  return process.env.NODE_ENV === "production" ? null : "http://localhost:3000";
}

export async function inviteClient(formData: FormData): Promise<
  { ok: true; emailSent: boolean; acceptUrl?: string; message: string } | { ok: false; error: string }
> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const projectId = String(formData.get("project_id") || "");
  if (!email || !/^[0-9a-f-]{36}$/i.test(projectId)) {
    return { ok: false, error: "Choisissez un chantier et saisissez l'e-mail du client." };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Non authentifié" };
  if (!rateLimit(`invite:${user.id}`, 20, 3_600_000)) {
    return { ok: false, error: "Trop d'invitations en peu de temps. Réessayez plus tard." };
  }

  // Droits (patron/admin du chantier), jeton, hash, audit : tout est vérifié et fait dans la base
  const { data: token, error } = await supabase.rpc("create_client_invitation", {
    p_project: projectId,
    p_email: email,
  });
  if (error || !token) {
    const m = error?.message || "";
    return {
      ok: false,
      error: m.includes("forbidden") ? "Réservé au patron."
        : m.includes("user_is_internal_member") ? "Cette adresse appartient déjà à un membre de l'équipe."
        : m.includes("invalid_email") ? "Adresse e-mail invalide."
        : "Invitation impossible.",
    };
  }

  const base = appUrl();
  if (!base) return { ok: false, error: "NEXT_PUBLIC_APP_URL n'est pas configuré." };
  const acceptUrl = `${base}/client/accept?token=${token}`;

  const [{ data: project }, ] = await Promise.all([supabase.from("projects").select("name, organizations(name)").eq("id", projectId).maybeSingle()]);
  const org = (project as { organizations?: { name?: string } | null } | null)?.organizations?.name;
  const sent = await sendInvitationEmail({
    to: email,
    projectName: (project as { name?: string } | null)?.name || "votre chantier",
    organizationName: org || "Votre entreprise",
    acceptUrl,
  });

  return {
    ok: true,
    emailSent: sent.ok,
    acceptUrl: sent.ok ? undefined : acceptUrl,
    message: sent.ok
      ? `Invitation envoyée à ${email}.`
      : `Invitation créée, mais l'e-mail n'est pas parti (${sent.error}). Copiez le lien ci-dessous et envoyez-le vous-même (WhatsApp, SMS…).`,
  };
}

export async function revokeClient(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const id = String(formData.get("id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Identifiant invalide" };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Non authentifié" };
  const { error } = await supabase.rpc("revoke_client_access", { p_project_client_id: id });
  return error ? { ok: false, error: "Révocation impossible." } : { ok: true };
}

export async function revokeInvitation(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const id = String(formData.get("id") || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Identifiant invalide" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_client_invitation", { p_invitation: id });
  return error ? { ok: false, error: "Annulation impossible." } : { ok: true };
}
