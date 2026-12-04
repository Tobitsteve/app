"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    // Réponse identique que le compte existe ou non (pas d'énumération de comptes)
    setSent(true);
    setLoading(false);
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-primary-900">Mot de passe oublié</h2>
        <p className="mt-1 text-sm text-muted-foreground">Saisissez votre e-mail : nous vous enverrons un lien pour en choisir un nouveau.</p>
      </div>
      {sent ? (
        <div className="rounded-md bg-emerald-50 p-4 text-sm text-emerald-800" role="status">
          Si un compte existe pour cette adresse, un e-mail vient d&apos;être envoyé. Le lien est valable un temps limité.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" required />
          </div>
          <Button type="submit" variant="accent" size="lg" className="w-full" disabled={loading}>{loading ? "Envoi…" : "Envoyer le lien"}</Button>
        </form>
      )}
      <p className="text-center text-sm"><Link href="/login" className="font-medium text-accent-700 hover:underline">Retour à la connexion</Link></p>
    </div>
  );
}
