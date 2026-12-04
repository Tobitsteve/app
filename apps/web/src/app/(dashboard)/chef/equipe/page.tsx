"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { selectCls, errorCls } from "@/lib/ui";

type Adv = { workerId: string; projectId: string; name: string };
type Row = { project_id: string; workers: { id: string; full_name: string; trade: string | null; phone: string | null } | null; projects: { name: string } | null };

export default function ChefEquipe() {
  const { organizationId, user } = useUser();
  const [rows, setRows] = useState<Row[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ full_name: "", trade: "", phone: "", daily_rate: "", project_id: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adv, setAdv] = useState<Adv | null>(null);
  const [advAmount, setAdvAmount] = useState("");
  const [advMsg, setAdvMsg] = useState<string | null>(null);

  async function sendAdvance(e: React.FormEvent) {
    e.preventDefault();
    if (!adv || !organizationId || !user) return;
    const amount = Number(advAmount);
    if (!amount || amount <= 0) return setError("Montant invalide.");
    setError(null);
    // Brouillon : le patron ou le comptable valide avant tout paiement
    const { error: err } = await createClient().from("worker_payments").insert({
      organization_id: organizationId, worker_id: adv.workerId, project_id: adv.projectId, amount, notes: "Avance sur salaire (saisie chef)", author_id: user.id, status: "brouillon",
    });
    if (err) return setError("Enregistrement impossible.");
    setAdv(null); setAdvAmount(""); setAdvMsg("Avance enregistrée : en attente de validation par le patron.");
  }

  const load = useCallback(async () => {
    if (!organizationId) return;
    const s = createClient();
    const [a, p] = await Promise.all([
      s.from("worker_assignments").select("project_id, workers(id, full_name, trade, phone), projects(name)").eq("organization_id", organizationId).is("deleted_at", null),
      s.from("projects").select("id, name").eq("organization_id", organizationId).is("deleted_at", null).order("name"),
    ]);
    setRows((a.data ?? []) as unknown as Row[]);
    const pr = (p.data ?? []) as { id: string; name: string }[];
    setProjects(pr);
    setF((x) => ({ ...x, project_id: x.project_id || pr[0]?.id || "" }));
  }, [organizationId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!organizationId || !user) return;
    setError(null);
    if (f.full_name.trim().length < 2 || !f.project_id) return setError("Indiquez le nom et le chantier.");
    const rate = f.daily_rate ? Number(f.daily_rate) : null;
    if (rate !== null && (Number.isNaN(rate) || rate < 0)) return setError("Tarif invalide.");
    setSaving(true);
    const s = createClient();
    const { data: w, error: we } = await s.from("workers").insert({
      organization_id: organizationId, full_name: f.full_name.trim(), trade: f.trade.trim() || null, phone: f.phone.trim() || null, daily_rate: rate, created_by: user.id,
    }).select("id").single();
    if (we || !w) { setSaving(false); return setError("Création impossible."); }
    const { error: ae } = await s.from("worker_assignments").insert({ organization_id: organizationId, worker_id: w.id, project_id: f.project_id, start_date: new Date().toISOString().slice(0, 10) });
    setSaving(false);
    if (ae) return setError("Ouvrier créé, mais l'affectation au chantier a échoué.");
    setOpen(false);
    setF({ full_name: "", trade: "", phone: "", daily_rate: "", project_id: f.project_id });
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={Users} title="Équipe" description="Les ouvriers de vos chantiers" action={<Button variant="accent" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Nouvel ouvrier</Button>} />
      {advMsg && <div className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{advMsg}</div>}
      {rows.length === 0 && <EmptyState icon={Users} title="Aucun ouvrier" description="Ajoutez les ouvriers de votre chantier pour suivre leurs présences." />}
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map((r, i) => r.workers && (
          <div key={r.workers.id + i} className="rounded-xl border bg-card p-4">
            <p className="font-medium">{r.workers.full_name}</p>
            <p className="text-sm text-muted-foreground">{[r.workers.trade, r.projects?.name].filter(Boolean).join(" · ")}</p>
            {r.workers.phone && <a className="text-sm text-accent-700" href={`tel:${r.workers.phone}`}>{r.workers.phone}</a>}
            <div className="mt-2"><Button size="sm" variant="outline" onClick={() => { setAdv({ workerId: r.workers!.id, projectId: r.project_id, name: r.workers!.full_name }); setError(null); setAdvMsg(null); }}>Saisir une avance</Button></div>
          </div>
        ))}
      </div>
      <Dialog open={!!adv} onOpenChange={(o) => !o && setAdv(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Avance pour {adv?.name}</DialogTitle></DialogHeader>
          <form onSubmit={sendAdvance} className="space-y-4">
            {error && <div className={errorCls} role="alert">{error}</div>}
            <div className="space-y-2"><Label htmlFor="a-m">Montant (FCFA)</Label><Input id="a-m" inputMode="decimal" value={advAmount} onChange={(e) => setAdvAmount(e.target.value.replace(/[^0-9.]/g, ""))} /></div>
            <p className="text-xs text-muted-foreground">La saisie reste en brouillon tant que le patron ne l&apos;a pas validée.</p>
            <DialogFooter><Button type="submit" variant="accent">Enregistrer</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nouvel ouvrier</DialogTitle></DialogHeader>
          <form onSubmit={add} className="space-y-4">
            {error && <div className={errorCls} role="alert">{error}</div>}
            <div className="space-y-2"><Label htmlFor="w-n">Nom complet *</Label><Input id="w-n" value={f.full_name} maxLength={120} onChange={(e) => setF({ ...f, full_name: e.target.value })} required /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="w-t">Métier</Label><Input id="w-t" value={f.trade} maxLength={60} onChange={(e) => setF({ ...f, trade: e.target.value })} placeholder="Maçon" /></div>
              <div className="space-y-2"><Label htmlFor="w-p">Téléphone</Label><Input id="w-p" type="tel" inputMode="tel" value={f.phone} maxLength={30} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="w-r">Tarif journalier (FCFA)</Label><Input id="w-r" inputMode="decimal" value={f.daily_rate} onChange={(e) => setF({ ...f, daily_rate: e.target.value.replace(/[^0-9.]/g, "") })} /></div>
              <div className="space-y-2"><Label htmlFor="w-c">Chantier *</Label><select id="w-c" className={selectCls} value={f.project_id} onChange={(e) => setF({ ...f, project_id: e.target.value })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            </div>
            <DialogFooter><Button type="submit" variant="accent" disabled={saving}>{saving ? "Enregistrement…" : "Ajouter"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
