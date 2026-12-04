"use client";

import { useCallback, useEffect, useState } from "react";
import { FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { selectCls, errorCls, fmtDate } from "@/lib/ui";

type Report = { id: string; report_type: string; period_start: string; period_end: string; summary: string; progress_percent: number | null; status: string; review_comment: string | null; projects: { name: string } | null };
const TYPES: Record<string, string> = { daily: "Journalier", weekly: "Hebdomadaire", monthly: "Mensuel" };
const today = () => new Date().toISOString().slice(0, 10);

export default function ChefRapports() {
  const { organizationId, user } = useUser();
  const [reports, setReports] = useState<Report[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ project_id: "", report_type: "daily", period_start: today(), period_end: today(), summary: "", progress_percent: "", workforce_count: "", obstacles: "", weather: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!organizationId) return;
    const s = createClient();
    const [r, p] = await Promise.all([
      s.from("project_reports").select("id, report_type, period_start, period_end, summary, progress_percent, status, review_comment, projects(name)").eq("organization_id", organizationId).is("deleted_at", null).order("period_start", { ascending: false }).limit(50),
      s.from("projects").select("id, name").eq("organization_id", organizationId).is("deleted_at", null).order("name"),
    ]);
    setReports((r.data ?? []) as unknown as Report[]);
    const pr = (p.data ?? []) as { id: string; name: string }[];
    setProjects(pr);
    setF((x) => ({ ...x, project_id: x.project_id || pr[0]?.id || "" }));
  }, [organizationId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!organizationId || !user) return;
    setError(null);
    if (f.summary.trim().length < 3) return setError("Décrivez l'activité (3 caractères minimum).");
    if (f.period_end < f.period_start) return setError("La fin de période doit suivre le début.");
    const prog = f.progress_percent === "" ? null : Number(f.progress_percent);
    if (prog !== null && (prog < 0 || prog > 100)) return setError("L'avancement doit être entre 0 et 100.");
    setSaving(true);
    const { error: err } = await createClient().from("project_reports").insert({
      organization_id: organizationId, project_id: f.project_id, report_type: f.report_type, period_start: f.period_start, period_end: f.period_end,
      summary: f.summary.trim(), progress_percent: prog, workforce_count: f.workforce_count ? Number(f.workforce_count) : null,
      obstacles: f.obstacles.trim() || null, weather: f.weather.trim() || null, status: "submitted", author_id: user.id,
    });
    setSaving(false);
    if (err) return setError("Envoi impossible : ce chantier doit vous être affecté.");
    setOpen(false);
    setF((x) => ({ ...x, summary: "", obstacles: "", weather: "", progress_percent: "", workforce_count: "" }));
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={FileText} title="Rapports" description="Vos comptes rendus transmis au patron" action={<Button variant="accent" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Nouveau rapport</Button>} />
      {reports.length === 0 && <EmptyState icon={FileText} title="Aucun rapport" description="Transmettez un rapport journalier, hebdomadaire ou mensuel." />}
      <div className="space-y-3">
        {reports.map((r) => (
          <article key={r.id} className="rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{TYPES[r.report_type]} · {r.projects?.name}</p>
              <Badge variant={r.status === "reviewed" ? "success" : "info"}>{r.status === "reviewed" ? "Validé" : "Transmis"}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">{fmtDate(r.period_start)}{r.period_end !== r.period_start ? ` → ${fmtDate(r.period_end)}` : ""}{r.progress_percent != null ? ` · ${r.progress_percent} %` : ""}</p>
            <p className="mt-2 whitespace-pre-line text-sm">{r.summary}</p>
            {r.review_comment && <p className="mt-2 rounded-md bg-muted p-2 text-xs">Retour du patron : {r.review_comment}</p>}
          </article>
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nouveau rapport</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            {error && <div className={errorCls} role="alert">{error}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="r-p">Chantier</Label><select id="r-p" className={selectCls} value={f.project_id} onChange={(e) => setF({ ...f, project_id: e.target.value })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
              <div className="space-y-2"><Label htmlFor="r-t">Type</Label><select id="r-t" className={selectCls} value={f.report_type} onChange={(e) => setF({ ...f, report_type: e.target.value })}>{Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div className="space-y-2"><Label htmlFor="r-s">Du</Label><Input id="r-s" type="date" value={f.period_start} onChange={(e) => setF({ ...f, period_start: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="r-e">Au</Label><Input id="r-e" type="date" value={f.period_end} onChange={(e) => setF({ ...f, period_end: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="r-a">Avancement %</Label><Input id="r-a" inputMode="numeric" value={f.progress_percent} onChange={(e) => setF({ ...f, progress_percent: e.target.value.replace(/\D/g, "").slice(0, 3) })} /></div>
              <div className="space-y-2"><Label htmlFor="r-w">Effectif présent</Label><Input id="r-w" inputMode="numeric" value={f.workforce_count} onChange={(e) => setF({ ...f, workforce_count: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="r-su">Activité réalisée *</Label><Textarea id="r-su" rows={4} maxLength={5000} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="r-o">Obstacles / difficultés (interne)</Label><Textarea id="r-o" rows={2} maxLength={3000} value={f.obstacles} onChange={(e) => setF({ ...f, obstacles: e.target.value })} /></div>
            <DialogFooter><Button type="submit" variant="accent" disabled={saving}>{saving ? "Envoi…" : "Transmettre"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
