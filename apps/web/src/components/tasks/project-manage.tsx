"use client";

import { useEffect, useState } from "react";
import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { selectCls, errorCls } from "@/lib/ui";
import { PROJECT_STATUS_LABELS } from "@/constants/statuses";

export type ManagedProject = {
  id: string; organization_id: string; name: string; description: string | null; location: string | null; client_name: string | null;
  status: string; budget_total: number | null; start_date: string | null; planned_end_date: string | null; conducteur_id: string | null;
};

/** Modifier, clôturer, archiver un chantier et (ré)affecter son chef — réservé au patron/admin (vérifié en base). */
export function ProjectManage({ project, onSaved }: { project: ManagedProject; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", description: "", location: "", client_name: "", status: "active", budget: "", start: "", end: "", chef: "" });
  const [chefs, setChefs] = useState<{ user_id: string; label: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- préremplissage du formulaire à l'ouverture
    setF({ name: project.name, description: project.description ?? "", location: project.location ?? "", client_name: project.client_name ?? "", status: project.status,
      budget: project.budget_total != null ? String(project.budget_total) : "", start: project.start_date ?? "", end: project.planned_end_date ?? "", chef: project.conducteur_id ?? "" });
    createClient().from("organization_members").select("user_id, profiles(full_name, email)").eq("organization_id", project.organization_id).eq("role", "conducteur").eq("status", "active")
      .then(({ data }) => setChefs(((data ?? []) as unknown as { user_id: string; profiles: { full_name: string | null; email: string | null } | null }[]).map((m) => ({ user_id: m.user_id, label: m.profiles?.full_name || m.profiles?.email || "Chef" }))));
  }, [open, project]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const budget = f.budget === "" ? 0 : Number(f.budget);
    if (f.name.trim().length < 2) return setError("Le nom est obligatoire.");
    if (Number.isNaN(budget) || budget < 0) return setError("Budget invalide.");
    if (f.start && f.end && f.end < f.start) return setError("La fin prévue doit suivre le début.");
    if (f.status === "archived" && !window.confirm("Archiver ce chantier ? Il disparaîtra des listes actives.")) return;
    setSaving(true);
    const sb = createClient();
    const { error: err } = await sb.from("projects").update({
      name: f.name.trim(), description: f.description.trim() || null, location: f.location.trim() || null, client_name: f.client_name.trim() || null,
      status: f.status, budget_total: budget, start_date: f.start || null, planned_end_date: f.end || null,
    }).eq("id", project.id);
    if (err) { setSaving(false); return setError("Modification impossible (réservée au patron)."); }
    if (f.chef && f.chef !== project.conducteur_id) {
      const { error: ae } = await sb.rpc("assign_project_chef", { p_project: project.id, p_user: f.chef });
      if (ae) { setSaving(false); return setError("Chantier modifié, mais l'affectation du chef a échoué."); }
    }
    setSaving(false); setOpen(false); onSaved();
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Settings2 className="h-4 w-4" />Gérer</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Gérer le chantier</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-4">
            {error && <div className={errorCls} role="alert">{error}</div>}
            <div className="space-y-2"><Label htmlFor="g-n">Nom *</Label><Input id="g-n" value={f.name} maxLength={150} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="g-s">État</Label><select id="g-s" className={selectCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{Object.entries(PROJECT_STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div className="space-y-2"><Label htmlFor="g-c">Chef de chantier</Label><select id="g-c" className={selectCls} value={f.chef} onChange={(e) => setF({ ...f, chef: e.target.value })}><option value="">— Aucun —</option>{chefs.map((c) => <option key={c.user_id} value={c.user_id}>{c.label}</option>)}</select></div>
              <div className="space-y-2"><Label htmlFor="g-b">Budget (FCFA)</Label><Input id="g-b" inputMode="decimal" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value.replace(/[^0-9.]/g, "") })} /></div>
              <div className="space-y-2"><Label htmlFor="g-cl">Client</Label><Input id="g-cl" value={f.client_name} maxLength={150} onChange={(e) => setF({ ...f, client_name: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="g-d">Début</Label><Input id="g-d" type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="g-e">Fin prévue</Label><Input id="g-e" type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="g-l">Localisation</Label><Input id="g-l" value={f.location} maxLength={200} onChange={(e) => setF({ ...f, location: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="g-de">Description</Label><Textarea id="g-de" rows={3} maxLength={3000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
            <DialogFooter><Button type="submit" variant="accent" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
