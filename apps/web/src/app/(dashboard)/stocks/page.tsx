"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Package, AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Material = {
  id: string;
  name: string;
  unit: string;
  min_threshold: number;
  is_active: boolean;
};

const MATERIAL_UNITS = [
  "sac",
  "tonne",
  "m³",
  "kg",
  "litre",
  "pièce",
  "rouleau",
  "barre",
  "m²",
  "ml",
];

export default function StocksPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    unit: "sac",
    description: "",
    min_threshold: "0",
  });

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data } = await supabase
        .from("materials")
        .select("id, name, unit, min_threshold, is_active")
        .eq("is_active", true)
        .order("name");
      if (data) setMaterials(data as Material[]);
      setLoading(false);
    }
    load();
  }, []);

  function updateField(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError("Non authentifié");
      setSaving(false);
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
      setSaving(false);
      return;
    }

    const { data: newMaterial, error: insertError } = await supabase
      .from("materials")
      .insert({
        organization_id: orgMember.organization_id,
        name: form.name,
        unit: form.unit,
        description: form.description || null,
        min_threshold: parseFloat(form.min_threshold) || 0,
        is_active: true,
      })
      .select()
      .single();

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    if (newMaterial) {
      setMaterials((prev) => [...prev, newMaterial as Material].sort((a, b) =>
        a.name.localeCompare(b.name)
      ));
    }

    setForm({ name: "", unit: "sac", description: "", min_threshold: "0" });
    setDialogOpen(false);
    setSaving(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50">
            <Package className="h-5 w-5 text-orange-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Matériaux et stocks</h1>
            <p className="text-sm text-muted-foreground">
              Catalogue et mouvements de stock
            </p>
          </div>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nouveau matériau
          </Button>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nouveau matériau</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="name">Nom du matériau *</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={(e) => updateField("name", e.target.value)}
                  placeholder="Ex: Ciment Portland"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="unit">Unité *</Label>
                  <Select
                    value={form.unit}
                    onValueChange={(v) => updateField("unit", v || "sac")}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MATERIAL_UNITS.map((u) => (
                        <SelectItem key={u} value={u}>
                          {u}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="min_threshold">Seuil d&apos;alerte</Label>
                  <Input
                    id="min_threshold"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.min_threshold}
                    onChange={(e) => updateField("min_threshold", e.target.value)}
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  placeholder="Description du matériau..."
                  rows={3}
                />
              </div>

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                >
                  Annuler
                </Button>
                <Button type="submit" disabled={saving || !form.name}>
                  {saving ? "Création..." : "Créer le matériau"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Chargement...</p>
      ) : materials.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-orange-50">
              <Package className="h-8 w-8 text-orange-600" />
            </div>
            <p className="text-muted-foreground">
              Aucun matériau. Ajoutez votre premier matériau.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {materials.map((m) => (
            <Card key={m.id} className="card-lift">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg">{m.name}</CardTitle>
                  {m.min_threshold > 0 && (
                    <Badge variant="outline" className="flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      Seuil: {m.min_threshold}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Unité : {m.unit}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}