"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/empty-state";
import { createClient } from "@/lib/supabase/client";
import { errorCls, fmtDate } from "@/lib/ui";
import { PROJECT_STATUS_LABELS, TRANSACTION_STATUS_LABELS } from "@/constants/statuses";

const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(Math.round(n)) + " FCFA";
const Loading = () => <p className="animate-pulse text-sm text-muted-foreground" role="status">Chargement…</p>;

/** Rapports transmis par le chef : le patron les consulte et les valide (lecture + validation, pas de modification). */
export function ProjectReportsTab({ projectId }: { projectId: string }) {
  type R = { id: string; report_type: string; period_start: string; period_end: string; summary: string; obstacles: string | null; progress_percent: number | null; workforce_count: number | null; status: string; review_comment: string | null };
  const [rows, setRows] = useState<R[] | null>(null);
  const [sel, setSel] = useState<R | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await createClient().from("project_reports").select("id, report_type, period_start, period_end, summary, obstacles, progress_percent, workforce_count, status, review_comment")
      .eq("project_id", projectId).is("deleted_at", null).order("period_start", { ascending: false }).limit(30);
    setRows((data ?? []) as R[]);
  }, [projectId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  async function validate(e: React.FormEvent) {
    e.preventDefault();
    if (!sel) return;
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    const { error: err } = await sb.from("project_reports").update({ status: "reviewed", reviewed_by: user?.id, reviewed_at: new Date().toISOString(), review_comment: comment.trim() || null }).eq("id", sel.id);
    if (err) return setError("Validation impossible (droits insuffisants).");
    setSel(null); setComment(""); setError(null); load();
  }

  if (!rows) return <Loading />;
  if (rows.length === 0) return <EmptyState icon={CheckCircle2} title="Aucun rapport reçu" description="Les rapports du chef de chantier apparaîtront ici." />;
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <article key={r.id} className="rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">{({ daily: "Journalier", weekly: "Hebdomadaire", monthly: "Mensuel" } as Record<string, string>)[r.report_type]} · {fmtDate(r.period_start)}{r.progress_percent != null && ` · ${r.progress_percent} %`}{r.workforce_count != null && ` · ${r.workforce_count} ouvriers`}</p>
            <Badge variant={r.status === "reviewed" ? "success" : "warning"}>{r.status === "reviewed" ? "Validé" : "À valider"}</Badge>
          </div>
          <p className="mt-2 whitespace-pre-line text-sm">{r.summary}</p>
          {r.obstacles && <p className="mt-2 rounded-md bg-rose-50 p-2 text-sm text-rose-800"><strong>Obstacles :</strong> {r.obstacles}</p>}
          {r.review_comment && <p className="mt-2 text-xs text-muted-foreground">Votre retour : {r.review_comment}</p>}
          {r.status !== "reviewed" && <Button size="sm" variant="accent" className="mt-3" onClick={() => { setSel(r); setError(null); }}>Valider ce rapport</Button>}
        </article>
      ))}
      <Dialog open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <DialogContent><DialogHeader><DialogTitle>Valider le rapport</DialogTitle></DialogHeader>
          <form onSubmit={validate} className="space-y-4">
            {error && <div className={errorCls} role="alert">{error}</div>}
            <div className="space-y-2"><Label htmlFor="v-c">Commentaire pour le chef (facultatif)</Label><Input id="v-c" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} /></div>
            <DialogFooter><Button type="submit" variant="accent">Valider</Button></DialogFooter></form></DialogContent>
      </Dialog>
    </div>
  );
}

/** Photos et justificatifs déposés par le chef sur ce chantier (liens signés, 5 minutes). */
export function ProjectPhotos({ projectId }: { projectId: string }) {
  type F = { id: string; storage_path: string; file_name: string; mime_type: string | null; url?: string };
  const [files, setFiles] = useState<F[] | null>(null);
  useEffect(() => {
    async function load() {
      const sb = createClient();
      const { data } = await sb.from("files").select("id, storage_path, file_name, mime_type").eq("project_id", projectId).is("deleted_at", null)
        .like("mime_type", "image/%").order("created_at", { ascending: false }).limit(24);
      const rows = (data ?? []) as F[];
      setFiles(await Promise.all(rows.map(async (f) => ({ ...f, url: (await sb.storage.from("buildtrack-files").createSignedUrl(f.storage_path, 300)).data?.signedUrl }))));
    }
    load();
  }, [projectId]);
  if (!files || files.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="mb-3 font-heading text-base font-semibold text-primary-900">Photos du chantier</h3>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {files.filter((f) => f.url).map((f) => <img key={f.id} src={f.url} alt={f.file_name} loading="lazy" className="aspect-square w-full rounded-lg border object-cover" />)}
      </div>
    </div>
  );
}

/** Équipe affectée + présences des 7 derniers jours. */
export function ProjectTeamTab({ projectId }: { projectId: string }) {
  type W = { workers: { id: string; full_name: string; trade: string | null } | null };
  const [team, setTeam] = useState<W[] | null>(null);
  const [att, setAtt] = useState<Record<string, { present: number; absent: number }>>({});
  useEffect(() => {
    const sb = createClient();
    const since = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    Promise.all([
      sb.from("worker_assignments").select("workers(id, full_name, trade)").eq("project_id", projectId).is("deleted_at", null),
      sb.from("attendance_records").select("worker_id, status").eq("project_id", projectId).gte("attendance_date", since),
    ]).then(([w, a]) => {
      const m: Record<string, { present: number; absent: number }> = {};
      for (const r of (a.data ?? []) as { worker_id: string; status: string }[]) {
        const e = (m[r.worker_id] ??= { present: 0, absent: 0 });
        if (r.status === "absent") e.absent++; else e.present++;
      }
      setAtt(m); setTeam((w.data ?? []) as unknown as W[]);
    });
  }, [projectId]);
  if (!team) return <Loading />;
  if (team.length === 0) return <EmptyState icon={CheckCircle2} title="Aucun ouvrier affecté" description="Le chef de chantier ajoute son équipe depuis son espace." />;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {team.map((t, i) => t.workers && (
        <div key={t.workers.id + i} className="rounded-xl border bg-card p-4 text-sm">
          <p className="font-medium">{t.workers.full_name}</p>
          <p className="text-xs text-muted-foreground">{t.workers.trade ?? "—"}</p>
          <p className="mt-2 text-xs">7 derniers jours : <strong className="text-emerald-700">{att[t.workers.id]?.present ?? 0} présent</strong> · <strong className="text-rose-700">{att[t.workers.id]?.absent ?? 0} absent</strong></p>
        </div>
      ))}
    </div>
  );
}

/** Dépenses du chantier et consommation du budget. */
export function ProjectExpensesTab({ projectId, budget }: { projectId: string; budget: number }) {
  type T = { id: string; amount: number; transaction_date: string; description: string | null; status: string };
  const [rows, setRows] = useState<T[] | null>(null);
  useEffect(() => {
    createClient().from("financial_transactions").select("id, amount, transaction_date, description, status").eq("project_id", projectId).eq("type", "depense").is("deleted_at", null)
      .order("transaction_date", { ascending: false }).limit(50).then(({ data }) => setRows((data ?? []) as T[]));
  }, [projectId]);
  if (!rows) return <Loading />;
  const spent = rows.filter((t) => t.status === "approuve" || t.status === "paye").reduce((a, t) => a + Number(t.amount), 0);
  const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4">
        <div className="mb-1.5 flex justify-between text-sm"><span>Dépensé : <strong>{fcfa(spent)}</strong> sur {fcfa(budget)}</span><strong className={pct >= 90 ? "text-rose-600" : ""}>{budget > 0 ? `${pct} %` : "—"}</strong></div>
        <div className="h-3 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${pct >= 90 ? "bg-rose-500" : "bg-accent-500"}`} style={{ width: `${pct}%` }} /></div>
      </div>
      {rows.length === 0 ? <EmptyState icon={CheckCircle2} title="Aucune dépense" description="Les dépenses de ce chantier apparaîtront ici." /> : rows.map((t) => (
        <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 text-sm">
          <div><p className="font-medium">{fcfa(Number(t.amount))}</p><p className="text-xs text-muted-foreground">{t.description ?? "—"} · {fmtDate(t.transaction_date)}</p></div>
          <Badge variant={t.status === "approuve" || t.status === "paye" ? "success" : t.status === "rejete" ? "destructive" : "secondary"}>{TRANSACTION_STATUS_LABELS[t.status as keyof typeof TRANSACTION_STATUS_LABELS] ?? t.status}</Badge>
        </div>
      ))}
    </div>
  );
}

/** Mouvements de stock du chantier (validation depuis la page Stocks). */
export function ProjectStockTab({ projectId }: { projectId: string }) {
  type M = { id: string; movement_type: string; quantity: number; status: string; movement_date: string; materials: { name: string; unit: string } | null };
  const [rows, setRows] = useState<M[] | null>(null);
  useEffect(() => {
    createClient().from("stock_movements").select("id, movement_type, quantity, status, movement_date, materials(name, unit)").eq("project_id", projectId).is("deleted_at", null)
      .order("movement_date", { ascending: false }).limit(40).then(({ data }) => setRows((data ?? []) as unknown as M[]));
  }, [projectId]);
  if (!rows) return <Loading />;
  if (rows.length === 0) return <EmptyState icon={CheckCircle2} title="Aucun mouvement de stock" description="Les entrées et sorties apparaîtront ici." />;
  return (
    <div className="space-y-2">
      {rows.map((m) => (
        <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-3 text-sm">
          <div><p className="font-medium">{m.movement_type} · {m.quantity} {m.materials?.unit} {m.materials?.name}</p><p className="text-xs text-muted-foreground">{fmtDate(m.movement_date)}</p></div>
          <Badge variant={m.status === "validated" ? "success" : m.status === "rejected" ? "destructive" : "warning"}>{m.status === "validated" ? "Validé" : m.status === "rejected" ? "Rejeté" : "En attente"}</Badge>
        </div>
      ))}
    </div>
  );
}

export { PROJECT_STATUS_LABELS };
