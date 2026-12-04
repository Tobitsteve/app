"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

export default function NewExpensePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);

  const [form, setForm] = useState(() => ({
    project_id: "",
    amount: "",
    category_id: "",
    description: "",
    transaction_date: new Date().toISOString().split("T")[0],
    payment_method: "especes",
    supplier_name: "",
  }));

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data: orgMember } = await supabase
        .from("organization_members")
        .select("organization_id")
        .eq("status", "active")
        .single();

      if (orgMember) {
        const [projRes, catRes] = await Promise.all([
          supabase
            .from("projects")
            .select("id, name")
            .eq("organization_id", orgMember.organization_id)
            .neq("status", "archived"),
          supabase
            .from("budget_categories")
            .select("id, name")
            .eq("organization_id", orgMember.organization_id)
            .eq("is_active", true),
        ]);
        if (projRes.data) setProjects(projRes.data);
        if (catRes.data) setCategories(catRes.data);
      }
    }
    load();
  }, []);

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

    const { data: orgMember } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .single();

    if (!orgMember) {
      setError("Aucune entreprise associée");
      setLoading(false);
      return;
    }

    const { error: insertError } = await supabase.from("financial_transactions").insert({
      organization_id: orgMember.organization_id,
      project_id: form.project_id || null,
      type: "depense",
      amount: parseFloat(form.amount),
      category_id: form.category_id || null,
      description: form.description || null,
      transaction_date: form.transaction_date,
      payment_method: form.payment_method,
      status: "brouillon",
      submitted_by: user.id,
    });

    if (insertError) {
      setError(insertError.message);
      setLoading(false);
      return;
    }

    router.push("/finances");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary-900">Nouvelle dépense</h1>
        <p className="text-sm text-muted-foreground">
          Enregistrez une nouvelle dépense
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Détails de la dépense</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="project_id">Chantier</Label>
              <select
                id="project_id"
                value={form.project_id}
                onChange={(e) => updateField("project_id", e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Sélectionner un chantier</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="amount">Montant (FCFA) *</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.amount}
                  onChange={(e) => updateField("amount", e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category_id">Catégorie</Label>
                <select
                  id="category_id"
                  value={form.category_id}
                  onChange={(e) => updateField("category_id", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Sélectionner une catégorie</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Motif / Description</Label>
              <textarea
                id="description"
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Description de la dépense..."
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="transaction_date">Date</Label>
                <Input
                  id="transaction_date"
                  type="date"
                  value={form.transaction_date}
                  onChange={(e) => updateField("transaction_date", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="payment_method">Mode de paiement</Label>
                <select
                  id="payment_method"
                  value={form.payment_method}
                  onChange={(e) => updateField("payment_method", e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="especes">Espèces</option>
                  <option value="virement">Virement bancaire</option>
                  <option value="mobile_money">Mobile Money</option>
                  <option value="cheque">Chèque</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => router.back()}>
                Annuler
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Enregistrement..." : "Enregistrer comme brouillon"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}