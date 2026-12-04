"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

export default function OnboardingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    legal_name: "",
    registration_number: "",
    tax_id: "",
    city: "",
    country: "Cameroun",
    currency: "XAF",
    timezone: "Africa/Douala",
    phone: "",
    email: "",
    address: "",
  });

  function updateField(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError("Non authentifié");
      setLoading(false);
      return;
    }

    // Création atomique : entreprise + rôle patron + catégories par défaut (fonction SQL sécurisée)
    const { error: orgError } = await supabase.rpc("create_organization", {
      p_name: form.name,
      p_legal_name: form.legal_name || null,
      p_registration_number: form.registration_number || null,
      p_tax_id: form.tax_id || null,
      p_city: form.city || null,
      p_country: form.country,
      p_currency: form.currency,
      p_timezone: form.timezone,
      p_phone: form.phone || null,
      p_email: form.email || null,
      p_address: form.address || null,
    });

    if (orgError) {
      setError(
        orgError.message.includes("too_many_organizations")
          ? "Vous avez atteint le nombre maximum d'entreprises."
          : "Impossible de créer l'entreprise. Vérifiez les informations saisies."
      );
      setLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary-900">Créer votre entreprise</h1>
        <p className="text-sm text-muted-foreground">
          Configurez votre espace BuildTrack
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Informations de l&apos;entreprise</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="legal_name">Raison sociale *</Label>
              <Input
                id="legal_name"
                value={form.legal_name}
                onChange={(e) => updateField("legal_name", e.target.value)}
                placeholder="BTP Cameroun SARL"
                required
              />
              <p className="text-xs text-muted-foreground">
                Nom officiel de l&apos;entreprise. Elle est identifiée par votre compte sécurisé, jamais par un mot de passe partagé.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Nom commercial *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="BTP Cameroun SARL"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="country">Pays</Label>
                <Input
                  id="country"
                  value={form.country}
                  onChange={(e) => updateField("country", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="currency">Devise</Label>
                <Input
                  id="currency"
                  value={form.currency}
                  onChange={(e) => updateField("currency", e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="timezone">Fuseau horaire</Label>
              <Input
                id="timezone"
                value={form.timezone}
                onChange={(e) => updateField("timezone", e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="phone">Téléphone</Label>
                <Input
                  id="phone"
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  placeholder="+237 6XX XXX XXX"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="contact@entreprise.cm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="city">Ville</Label>
                <Input id="city" value={form.city} onChange={(e) => updateField("city", e.target.value)} placeholder="Douala" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="registration_number">RCCM</Label>
                <Input id="registration_number" value={form.registration_number} onChange={(e) => updateField("registration_number", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tax_id">NIU</Label>
                <Input id="tax_id" value={form.tax_id} onChange={(e) => updateField("tax_id", e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Adresse</Label>
              <Input
                id="address"
                value={form.address}
                onChange={(e) => updateField("address", e.target.value)}
                placeholder="Adresse de l'entreprise"
              />
            </div>

            <Button type="submit" variant="accent" size="lg" className="w-full" disabled={loading}>
              {loading ? "Création..." : "Créer mon entreprise"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}