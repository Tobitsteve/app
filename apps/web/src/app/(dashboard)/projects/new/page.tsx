"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";

export default function NewProjectPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    code: "",
    client_name: "",
    description: "",
    location: "",
    start_date: "",
    end_date: "",
    budget_total: "",
    chef_id: "",
  });
  const { organizationId, isPatron, loading: userLoading } = useUser();
  const [chefs, setChefs] = useState<{ user_id: string; label: string }[]>([]);

  // Chefs de chantier disponibles = membres actifs au rôle « conducteur »
  useEffect(() => {
    if (!organizationId) return;
    async function loadChefs() {
      const supabase = createClient();
      const { data } = await supabase
        .from("organization_members")
        .select("user_id, profiles(full_name, email)")
        .eq("organization_id", organizationId)
        .eq("role", "conducteur")
        .eq("status", "active");
      setChefs(
        ((data ?? []) as unknown as { user_id: string; profiles: { full_name: string | null; email: string | null } | null }[]).map((m) => ({
          user_id: m.user_id,
          label: m.profiles?.full_name || m.profiles?.email || "Chef de chantier",
        }))
      );
    }
    loadChefs();
  }, [organizationId]);

  function updateField(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!organizationId) {
      setError("Aucune entreprise active. Créez d'abord votre entreprise.");
      return;
    }
    const budget = form.budget_total ? Number(form.budget_total) : 0;
    if (Number.isNaN(budget) || budget < 0) {
      setError("Le budget doit être un nombre positif.");
      return;
    }
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      setError("La date de fin doit être postérieure à la date de début.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError("Non authentifié");
      setLoading(false);
      return;
    }

    const { data: project, error: insertError } = await supabase
      .from("projects")
      .insert({
        organization_id: organizationId,
        name: form.name.trim(),
        code: form.code.trim() || null,
        client_name: form.client_name.trim() || null,
        description: form.description.trim() || null,
        location: form.location.trim() || null,
        start_date: form.start_date || null,
        planned_end_date: form.end_date || null,
        budget_total: budget,
        status: form.chef_id ? "active" : "draft",
        created_by: user.id,
      })
      .select("id")
      .single();

    if (insertError || !project) {
      setError(
        insertError?.code === "23505"
          ? "Ce code de chantier existe déjà."
          : "Création impossible. Seuls le patron et les administrateurs peuvent créer un chantier."
      );
      setLoading(false);
      return;
    }

    // Affectation tracée (audit + notification du chef) via la fonction SQL sécurisée
    if (form.chef_id) {
      const { error: assignError } = await supabase.rpc("assign_project_chef", {
        p_project: project.id,
        p_user: form.chef_id,
      });
      if (assignError) {
        setError("Chantier créé, mais l'affectation du chef a échoué. Réessayez depuis la fiche du chantier.");
        setLoading(false);
        router.push(`/projects/${project.id}`);
        return;
      }
    }

    router.push(`/projects/${project.id}`);
    router.refresh();
  }

  if (!userLoading && !isPatron) {
    return (
      <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
        Seul le patron peut créer un chantier.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary-900">Nouveau chantier</h1>
        <p className="text-sm text-muted-foreground">
          Créez un nouveau chantier de construction
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Informations du chantier</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="name">Nom du chantier *</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="Construction maison — Douala"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="code">Code interne</Label>
                <Input
                  id="code"
                  value={form.code}
                  onChange={(e) => updateField("code", e.target.value)}
                  placeholder="CH-001"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="client_name">Client</Label>
                <Input
                  id="client_name"
                  value={form.client_name}
                  onChange={(e) => updateField("client_name", e.target.value)}
                  placeholder="Nom du client"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Localisation</Label>
              <Input
                id="location"
                value={form.location}
                onChange={(e) => updateField("location", e.target.value)}
                placeholder="Adresse du chantier"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <textarea
                id="description"
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Description du chantier..."
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="start_date">Date de début</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={form.start_date}
                  onChange={(e) => updateField("start_date", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">Date de fin prévue</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={form.end_date}
                  onChange={(e) => updateField("end_date", e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Annuler
              </Button>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="budget_total">Budget prévu (FCFA)</Label>
                <Input
                  id="budget_total"
                  inputMode="decimal"
                  value={form.budget_total}
                  onChange={(e) => updateField("budget_total", e.target.value.replace(/[^0-9.]/g, ""))}
                  placeholder="25000000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="chef_id">Chef de chantier</Label>
                <select
                  id="chef_id"
                  value={form.chef_id}
                  onChange={(e) => updateField("chef_id", e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <option value="">— Affecter plus tard —</option>
                  {chefs.map((c) => (
                    <option key={c.user_id} value={c.user_id}>{c.label}</option>
                  ))}
                </select>
                {chefs.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Aucun chef pour l&apos;instant. Invitez-en un dans Paramètres → Utilisateurs.
                  </p>
                )}
              </div>
            </div>

              <Button type="submit" disabled={loading}>
                {loading ? "Création..." : "Créer le chantier"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}