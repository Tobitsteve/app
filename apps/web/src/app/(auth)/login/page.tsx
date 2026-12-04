"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { safeRedirect, GENERIC_LOGIN_ERROR } from "@/lib/security";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(GENERIC_LOGIN_ERROR);
      setLoading(false);
      return;
    }

    const redirect = safeRedirect(new URLSearchParams(window.location.search).get("redirect"));
    router.push(redirect);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight text-primary-900">Connexion</h2>
        <p className="text-sm text-muted-foreground">
          Entrez vos identifiants pour accéder à votre espace.
        </p>
      </div>

      {error && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="vous@exemple.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Mot de passe</Label>
        <Input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>

      <Button type="submit" variant="accent" size="lg" className="w-full" disabled={loading}>
        {loading ? "Connexion..." : "Se connecter"}
      </Button>

      <div className="text-center text-sm">
        <Link href="/forgot-password" className="font-medium text-accent-700 hover:underline">
          Mot de passe oublié ?
        </Link>
      </div>

      <div className="text-center text-sm text-muted-foreground">
        Pas encore de compte ?{" "}
        <Link href="/signup" className="font-medium text-accent-700 hover:underline">
          Créer un compte
        </Link>
      </div>
    </form>
  );
}