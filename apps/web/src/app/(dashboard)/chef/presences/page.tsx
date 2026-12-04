"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { selectCls, errorCls } from "@/lib/ui";

type Worker = { id: string; full_name: string; trade: string | null };
type Status = "present" | "absent" | "late" | "half_day";
const OPTIONS: { v: Status; label: string; hours: number; cls: string }[] = [
  { v: "present", label: "Présent", hours: 8, cls: "bg-emerald-600" },
  { v: "late", label: "Retard", hours: 7, cls: "bg-amber-500" },
  { v: "half_day", label: "½ journée", hours: 4, cls: "bg-sky-600" },
  { v: "absent", label: "Absent", hours: 0, cls: "bg-rose-600" },
];

export default function ChefPresences() {
  const { organizationId, user } = useUser();
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [project, setProject] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [marks, setMarks] = useState<Record<string, Status>>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!organizationId) return;
    createClient().from("projects").select("id, name").eq("organization_id", organizationId).is("deleted_at", null).order("name")
      .then(({ data }) => { const r = (data ?? []) as { id: string; name: string }[]; setProjects(r); setProject((p) => p || r[0]?.id || ""); });
  }, [organizationId]);

  const load = useCallback(async () => {
    if (!project) return;
    const s = createClient();
    const [w, a] = await Promise.all([
      s.from("worker_assignments").select("workers(id, full_name, trade)").eq("project_id", project).is("deleted_at", null),
      s.from("attendance_records").select("worker_id, status").eq("project_id", project).eq("attendance_date", date),
    ]);
    const list = ((w.data ?? []) as unknown as { workers: Worker | null }[]).map((r) => r.workers).filter(Boolean) as Worker[];
    setWorkers(list);
    setMarks(Object.fromEntries(((a.data ?? []) as { worker_id: string; status: Status }[]).map((r) => [r.worker_id, r.status])));
    setMsg(null);
  }, [project, date]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!organizationId || !user) return;
    setError(null); setMsg(null); setSaving(true);
    const rows = Object.entries(marks).map(([worker_id, status]) => ({
      organization_id: organizationId, worker_id, project_id: project, attendance_date: date, status,
      hours_worked: OPTIONS.find((o) => o.v === status)!.hours, author_id: user.id,
    }));
    const { error: err } = await createClient().from("attendance_records").upsert(rows, { onConflict: "worker_id,project_id,attendance_date" });
    setSaving(false);
    if (err) return setError("Enregistrement impossible : vérifiez que ce chantier vous est bien affecté.");
    setMsg(`Présences du ${new Date(date).toLocaleDateString("fr-FR")} enregistrées ✓`);
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={CalendarCheck} title="Présences" description="Pointage quotidien de l'équipe de votre chantier" />
      <div className="grid gap-3 sm:grid-cols-2 sm:max-w-xl">
        <div className="space-y-2"><Label htmlFor="p-p">Chantier</Label>
          <select id="p-p" className={selectCls} value={project} onChange={(e) => setProject(e.target.value)}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div className="space-y-2"><Label htmlFor="p-d">Date</Label><Input id="p-d" type="date" value={date} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} /></div>
      </div>
      {error && <div className={errorCls} role="alert">{error}</div>}
      {msg && <div className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{msg}</div>}
      {project && workers.length === 0 && <EmptyState icon={CalendarCheck} title="Aucun ouvrier sur ce chantier" description="Ajoutez des ouvriers depuis « Équipe »." />}
      <div className="space-y-3">
        {workers.map((w) => (
          <div key={w.id} className="rounded-xl border bg-card p-4">
            <p className="font-medium">{w.full_name}{w.trade && <span className="ml-2 text-xs text-muted-foreground">{w.trade}</span>}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {OPTIONS.map((o) => (
                <button key={o.v} type="button" aria-pressed={marks[w.id] === o.v} onClick={() => setMarks((m) => ({ ...m, [w.id]: o.v }))}
                  className={`min-h-11 rounded-lg border px-2 text-sm font-medium transition ${marks[w.id] === o.v ? `${o.cls} border-transparent text-white` : "bg-background hover:bg-muted"}`}>{o.label}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {workers.length > 0 && <Button variant="accent" size="lg" className="w-full sm:w-auto" onClick={save} disabled={saving || Object.keys(marks).length === 0}>{saving ? "Enregistrement…" : "Enregistrer les présences"}</Button>}
    </div>
  );
}
