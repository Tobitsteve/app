"use client";

import { useCallback, useEffect, useState } from "react";
import { Package, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { selectCls, errorCls, fmtDate } from "@/lib/ui";

type Mv = { id: string; movement_type: string; quantity: number; status: string; movement_date: string; materials: { name: string; unit: string } | null; projects: { name: string } | null };
const STATUS: Record<string, { label: string; v: "warning" | "success" | "destructive" }> = { pending: { label: "En attente de validation", v: "warning" }, validated: { label: "Validé", v: "success" }, rejected: { label: "Rejeté", v: "destructive" } };

export default function ChefStock() {
  const { organizationId, user } = useUser();
  const [moves, setMoves] = useState<Mv[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [materials, setMaterials] = useState<{ id: string; name: string; unit: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ project_id: "", material_id: "", movement_type: "sortie", quantity: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!organizationId) return;
    const s = createClient();
    const [m, p, mat] = await Promise.all([
      s.from("stock_movements").select("id, movement_type, quantity, status, movement_date, materials(name, unit), projects:project_id(name)").eq("organization_id", organizationId).is("deleted_at", null).order("movement_date", { ascending: false }).limit(40),
      s.from("projects").select("id, name").eq("organization_id", organizationId).is("deleted_at", null).order("name"),
      s.from("materials").select("id, name, unit").eq("organization_id", organizationId).eq("is_active", true).is("deleted_at", null).order("name"),
    ]);
    setMoves((m.data ?? []) as unknown as Mv[]);
    const pr = (p.data ?? []) as { id: string; name: string }[];
    const ma = (mat.data ?? []) as { id: string; name: string; unit: string }[];
    setProjects(pr); setMaterials(ma);
    setF((x) => ({ ...x, project_id: x.project_id || pr[0]?.id || "", material_id: x.material_id || ma[0]?.id || "" }));
  }, [organizationId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!organizationId || !user) return;
    setError(null);
    const qty = Number(f.quantity);
    if (!qty || qty <= 0) return setError("Saisissez une quantité positive.");
    setSaving(true);
    const { error: err } = await createClient().from("stock_movements").insert({
      organization_id: organizationId, project_id: f.project_id, material_id: f.material_id,
      movement_type: f.movement_type === "perte" ? "ajustement" : f.movement_type,
      quantity: f.movement_type === "perte" ? -qty : qty,
      notes: (f.movement_type === "perte" ? "PERTE — " : "") + (f.notes.trim() || "") || null, status: "pending", author_id: user.id,
    });
    setSaving(false);
    if (err) return setError(err.message.includes("Insufficient") ? "Stock insuffisant pour cette sortie." : "Enregistrement impossible : ce chantier doit vous être affecté.");
    setOpen(false);
    setF((x) => ({ ...x, quantity: "", notes: "" }));
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={Package} title="Stock du chantier" description="Déclarez les entrées et sorties ; le magasinier ou le patron les valide" action={<Button variant="accent" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Nouveau mouvement</Button>} />
      {moves.length === 0 && <EmptyState icon={Package} title="Aucun mouvement" description="Vos entrées et sorties de matériaux apparaîtront ici." />}
      <div className="space-y-2">
        {moves.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-4 text-sm">
            <div><p className="font-medium">{m.movement_type === "entree" ? "Entrée" : m.movement_type === "sortie" ? "Sortie" : m.movement_type} · {m.quantity} {m.materials?.unit} {m.materials?.name}</p>
              <p className="text-xs text-muted-foreground">{m.projects?.name} · {fmtDate(m.movement_date)}</p></div>
            <Badge variant={STATUS[m.status]?.v}>{STATUS[m.status]?.label}</Badge>
          </div>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nouveau mouvement de stock</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            {error && <div className={errorCls} role="alert">{error}</div>}
            <div className="space-y-2"><Label htmlFor="m-p">Chantier</Label><select id="m-p" className={selectCls} value={f.project_id} onChange={(e) => setF({ ...f, project_id: e.target.value })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div className="space-y-2"><Label htmlFor="m-m">Matériau</Label><select id="m-m" className={selectCls} value={f.material_id} onChange={(e) => setF({ ...f, material_id: e.target.value })}>{materials.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</select>
              {materials.length === 0 && <p className="text-xs text-muted-foreground">Aucun matériau au catalogue : demandez au magasinier ou au patron de l&apos;ajouter.</p>}</div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="m-t">Type</Label><select id="m-t" className={selectCls} value={f.movement_type} onChange={(e) => setF({ ...f, movement_type: e.target.value })}><option value="entree">Entrée (réception)</option><option value="sortie">Sortie (consommation)</option><option value="perte">Perte / casse / vol</option></select></div>
              <div className="space-y-2"><Label htmlFor="m-q">Quantité</Label><Input id="m-q" inputMode="decimal" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value.replace(/[^0-9.]/g, "") })} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="m-n">Note</Label><Input id="m-n" maxLength={300} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
            <DialogFooter><Button type="submit" variant="accent" disabled={saving || materials.length === 0}>{saving ? "Enregistrement…" : "Enregistrer"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
