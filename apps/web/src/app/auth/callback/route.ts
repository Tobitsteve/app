import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeRedirect } from "@/lib/security";

/** Retour des liens e-mail Supabase (réinitialisation, confirmation) : échange le code contre une session. */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const base = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/$/, "");
  const code = url.searchParams.get("code");
  const next = safeRedirect(url.searchParams.get("next"), "/dashboard");

  if (code && code.length < 200) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${base}${next}`);
  }
  return NextResponse.redirect(`${base}/login`);
}
