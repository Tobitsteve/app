"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import { createClient } from "@/lib/supabase/client";

type Info = { organization_name: string; role: string; email: string | null };

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrateur",
  conducteur: "Chef de chantier",
  comptable: "Comptable",
  magasinier: "Magasinier",
};

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [info, setInfo] = useState<Info | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "invalid">("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("get_invitation_info", { p_token: token });
      const row = Array.isArray(data) ? data[0] : data;
      if (error || !row) {
        setState("invalid");
        return;
      }
      setInfo(row as Info);
      setState("ready");
    }
    load();
  }, [token]);

  async function accept() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("accept_invitation", { p_token: token });
    if (error) {
      setError(
        error.message.includes("email_mismatch")
          ? "Cette invitation est destinée à une autre adresse e-mail. Connectez-vous avec le bon compte."
          : "Invitation invalide, expirée ou déjà utilisée."
      );
      setBusy(false);
      return;
    }
    window.location.href = info?.role === "conducteur" ? "/chef" : "/dashboard";
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-hero p-6">
      <div className="w-full max-w-md rounded-2xl bg-card p-8 shadow-2xl">
        <Logo showSlogan className="mb-6" />
        {state === "loading" && <p className="animate-pulse text-muted-foreground" role="status">Vérification de l&apos;invitation…</p>}
        {state === "invalid" && (
          <div className="space-y-4">
            <h1 className="text-xl font-bold text-primary-900">Invitation introuvable</h1>
            <p className="text-sm text-muted-foreground">
              Ce lien est invalide, expiré ou déjà utilisé. Demandez un nouveau lien à votre employeur.
            </p>
            <Button variant="outline" onClick={() => router.push("/login")}>Retour à la connexion</Button>
          </div>
        )}
        {state === "ready" && info && (
          <div className="space-y-5">
            <h1 className="text-xl font-bold text-primary-900">Rejoindre {info.organization_name}</h1>
            <p className="text-sm text-muted-foreground">
              Vous êtes invité(e) en tant que <strong>{ROLE_LABELS[info.role] ?? info.role}</strong>.
              {info.email && <> L&apos;invitation est réservée à <strong>{info.email}</strong>.</>}
            </p>
            {error && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</div>}
            <Button variant="accent" size="lg" className="w-full" onClick={accept} disabled={busy}>
              {busy ? "Validation…" : "Accepter l'invitation"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
