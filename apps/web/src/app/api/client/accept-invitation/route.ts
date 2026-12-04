import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";

const TOKEN_RE = /^[0-9a-f]{64}$/;

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  // Anti-CSRF : uniquement depuis notre propre site
  if (!sameOrigin(request)) {
    return NextResponse.json({ ok: false, error: "Requête refusée" }, { status: 403 });
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`accept:${ip}`, 10, 60_000)) {
    return NextResponse.json({ ok: false, error: "Trop de tentatives. Réessayez dans une minute." }, { status: 429 });
  }

  let token = "";
  try {
    const body = await request.json();
    token = typeof body?.token === "string" ? body.token.trim() : "";
  } catch {
    return NextResponse.json({ ok: false, error: "Requête invalide" }, { status: 400 });
  }
  if (!TOKEN_RE.test(token)) {
    return NextResponse.json({ ok: false, error: "Lien d'invitation invalide" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false, error: "Non authentifié" }, { status: 401 });

  // Le jeton est haché et vérifié DANS la base ; l'identité vient de la session (auth.uid()), jamais du navigateur
  const { data, error } = await supabase.rpc("accept_client_invitation", { p_token: token });
  if (error) {
    const msg = error.message || "";
    if (msg.includes("email_mismatch")) {
      return NextResponse.json({ ok: false, error: "Cette invitation est destinée à une autre adresse e-mail. Connectez-vous avec le bon compte." }, { status: 403 });
    }
    if (msg.includes("already_internal_member")) {
      return NextResponse.json({ ok: false, error: "Ce compte appartient déjà à l'équipe de l'entreprise." }, { status: 409 });
    }
    return NextResponse.json({ ok: false, error: "Invitation invalide, expirée ou déjà utilisée." }, { status: 400 });
  }
  return NextResponse.json({ ok: true, project_client_id: data });
}
