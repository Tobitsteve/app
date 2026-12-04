"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Plus, Users, Camera, ImagePlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Worker = {
  id: string;
  full_name: string;
  trade: string | null;
  payment_mode: string;
  daily_rate: number | null;
  status: string;
};

export default function PersonnelPage() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    trade: "",
    phone: "",
    payment_mode: "journalier",
    daily_rate: "",
    monthly_rate: "",
    notes: "",
  });

  // Photo(s) pour le chantier — optionnel
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data } = await supabase
        .from("workers")
        .select("id, full_name, trade, payment_mode, daily_rate, status")
        .order("full_name");
      if (data) setWorkers(data as Worker[]);
      setLoading(false);
    }
    load();
  }, []);

  function updateField(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handlePhotoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    // Contrôle type + taille (images uniquement, 10 Mo max)
    const valid = files.filter((f) => f.type.startsWith("image/") && f.size <= 10 * 1024 * 1024);
    setPhotos((prev) => [...prev, ...valid].slice(0, 8));
    valid.forEach((f) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (ev.target?.result) {
          setPhotoPreviews((prev) => [...prev, ev.target!.result as string].slice(0, 8));
        }
      };
      reader.readAsDataURL(f);
    });
  }

  function removePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPhotoPreviews((prev) => prev.filter((_, i) => i !== index));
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

    const { data: newWorker, error: insertError } = await supabase
      .from("workers")
      .insert({
        organization_id: orgMember.organization_id,
        full_name: form.full_name,
        trade: form.trade || null,
        phone: form.phone || null,
        payment_mode: form.payment_mode,
        daily_rate: form.daily_rate ? parseFloat(form.daily_rate) : null,
        monthly_rate: form.monthly_rate ? parseFloat(form.monthly_rate) : null,
        notes: form.notes || null,
        status: "active",
      })
      .select()
      .single();

    if (insertError || !newWorker) {
      setError(insertError?.message || "Erreur lors de la création");
      setSaving(false);
      return;
    }

    // Upload photos du chantier (optionnel) — bucket privé + entrée dans `files`
    for (const file of photos) {
      try {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const filePath = `${orgMember.organization_id}/workers/${newWorker.id}/${Date.now()}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("buildtrack-files")
          .upload(filePath, file, { contentType: file.type, upsert: false });

        if (!uploadError) {
          await supabase.from("files").insert({
            organization_id: orgMember.organization_id,
            project_id: null,
            file_path: filePath,
            file_name: file.name,
            file_type: file.type,
            file_size: file.size,
            category: "photo",
            uploaded_by: user.id,
          });
        }
      } catch {
        // L'ajout de photo ne bloque pas la création de l'ouvrier
      }
    }

    setWorkers((prev) => [...prev, newWorker as Worker].sort((a, b) => a.full_name.localeCompare(b.full_name)));
    resetForm();
    setDialogOpen(false);
    setSaving(false);
  }

  function resetForm() {
    setForm({ full_name: "", trade: "", phone: "", payment_mode: "journalier", daily_rate: "", monthly_rate: "", notes: "" });
    setPhotos([]);
    setPhotoPreviews([]);
    setError(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50">
            <Users className="h-5 w-5 text-teal-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Personnel</h1>
            <p className="text-sm text-muted-foreground">Ouvriers, équipes et présences</p>
          </div>
        </div>

        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nouvel ouvrier
          </Button>
          <DialogContent>
            <DialogHeader><DialogTitle>Nouvel ouvrier</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

              <div className="space-y-2">
                <Label htmlFor="full_name">Nom complet *</Label>
                <Input id="full_name" value={form.full_name} onChange={(e) => updateField("full_name", e.target.value)} placeholder="Jean Dupont" required />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="trade">Métier</Label>
                  <Input id="trade" value={form.trade} onChange={(e) => updateField("trade", e.target.value)} placeholder="Maçon, ferrailleur..." />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Téléphone</Label>
                  <Input id="phone" value={form.phone} onChange={(e) => updateField("phone", e.target.value)} placeholder="+237 6XX XXX XXX" />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Mode de rémunération</Label>
                  <Select value={form.payment_mode} onValueChange={(v) => { if (v) updateField("payment_mode", v); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="journalier">Journalier</SelectItem>
                      <SelectItem value="forfait">Forfait</SelectItem>
                      <SelectItem value="mensuel">Mensuel</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="daily_rate">Tarif journalier (FCFA)</Label>
                  <Input id="daily_rate" type="number" min="0" value={form.daily_rate} onChange={(e) => updateField("daily_rate", e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea id="notes" value={form.notes} onChange={(e) => updateField("notes", e.target.value)} rows={2} />
              </div>

              {/* ── Photos / images du chantier (optionnel) ───────────────── */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Camera className="h-4 w-4" />
                  Photos / images du chantier (optionnel)
                </Label>
                <div className="flex flex-wrap gap-2">
                  {photoPreviews.map((src, i) => (
                    <div key={i} className="relative h-20 w-20 overflow-hidden rounded-md border">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Aperçu ${i + 1}`} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removePhoto(i)}
                        className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"
                        aria-label="Retirer la photo"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-20 w-20 flex-col items-center justify-center rounded-md border-2 border-dashed text-muted-foreground hover:border-primary hover:text-primary"
                  >
                    <ImagePlus className="h-5 w-5" />
                    <span className="mt-1 text-[10px]">Ajouter</span>
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  capture="environment"
                  className="hidden"
                  onChange={handlePhotoSelect}
                />
                <p className="text-xs text-muted-foreground">
                  Photos du chantier (JPG/PNG, 10 Mo max, 8 max). Stockées dans un bucket privé. Sur mobile, prenez une photo directement.
                </p>
              </div>

              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Annuler</Button>
                <Button type="submit" disabled={saving || !form.full_name}>{saving ? "Création..." : "Créer l'ouvrier"}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Chargement...</p>
      ) : workers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-teal-50">
              <Users className="h-8 w-8 text-teal-600" />
            </div>
            <p className="text-muted-foreground">Aucun ouvrier. Ajoutez votre premier ouvrier.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {workers.map((w) => (
            <Card key={w.id}>
              <CardHeader className="pb-2"><CardTitle className="text-lg">{w.full_name}</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-1 text-sm">
                  {w.trade && <p className="text-muted-foreground">Métier : {w.trade}</p>}
                  <p className="text-muted-foreground">
                    Mode : {w.payment_mode}
                    {w.daily_rate && ` — ${w.daily_rate.toLocaleString("fr-FR")} FCFA/j`}
                  </p>
                  <Badge variant={w.status === "active" ? "default" : "secondary"}>{w.status}</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}