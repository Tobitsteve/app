"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { validatePassword, PASSWORD_MIN_LENGTH } from "@/lib/security";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState<"checking" | "yes" | "no">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setReady(data.user ? "yes" : "no"));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const problem = validatePassword(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError("Les deux mots de passe ne correspondent pas.");
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setLoading(false);
      return setError("Impossible de modifier le mot de passe. Le lien a peut-être expiré.");
    }
    await supabase.auth.signOut({ scope: "global" }); // ferme aussi les sessions ouvertes ailleurs
    setDone(true);
    setLoading(false);
  }

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-bold tracking-tight text-primary-900">Nouveau mot de passe</h2>
      {ready === "checking" && <p className="animate-pulse text-sm text-muted-foreground" role="status">Vérification du lien…</p>}
      {ready === "no" && (
        <div className="space-y-3 text-sm">
          <div className="rounded-md bg-destructive/10 p-3 text-destructive" role="alert">Ce lien est invalide ou a expiré.</div>
          <Link href="/forgot-password" className="font-medium text-accent-700 hover:underline">Demander un nouveau lien</Link>
        </div>
      )}
      {ready === "yes" && !done && (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</div>}
          <div className="space-y-2"><Label htmlFor="pw">Nouveau mot de passe</Label>
            <Input id="pw" type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="10 caractères minimum, lettres et chiffres" required /></div>
          <div className="space-y-2"><Label htmlFor="pw2">Confirmer</Label>
            <Input id="pw2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required /></div>
          <Button type="submit" variant="accent" size="lg" className="w-full" disabled={loading}>{loading ? "Enregistrement…" : "Enregistrer"}</Button>
        </form>
      )}
      {done && (
        <div className="space-y-3 text-sm">
          <div className="rounded-md bg-emerald-50 p-4 text-emerald-800" role="status">Mot de passe modifié. Toutes vos sessions ont été fermées par sécurité.</div>
          <Link href="/login" className="font-medium text-accent-700 hover:underline">Se connecter</Link>
        </div>
      )}
    </div>
  );
}
