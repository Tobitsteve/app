"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, Plus, ListChecks, Route, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { TaskTimeline, type TimelineTask } from "@/components/tasks/task-timeline";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, type TaskPriority, type TaskStatus } from "@/constants/statuses";

type Task = {
  id: string; project_id: string; title: string; description: string | null;
  status: TaskStatus; priority: TaskPriority; progress: number;
  start_date: string | null; due_date: string | null; assignee_id: string | null;
  projects: { name: string } | null;
};
type Project = { id: string; name: string };
type Member = { user_id: string; label: string };

const selectCls =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const STATUS_VARIANT: Record<string, "secondary" | "info" | "destructive" | "success" | "outline"> = {
  todo: "secondary", in_progress: "info", blocked: "destructive", done: "success", cancelled: "outline",
};

function friendlyError(code?: string, message = ""): string {
  if (message.includes("assignee must be") || message.includes("not assigned")) return "Ce responsable n'a pas accès à ce chantier.";
  if (code === "42501") return "Droits insuffisants pour cette action.";
  return "Enregistrement impossible. Vérifiez les informations.";
}

export function TasksBoard({ title, description }: { title: string; description: string }) {
  const { organizationId, user } = useUser();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<"graph" | "list">("graph");
  const [fProject, setFProject] = useState("all");
  const [fStatus, setFStatus] = useState("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ project_id: "", title: "", description: "", priority: "medium", start_date: "", due_date: "", assignee_id: "" });
  const [editing, setEditing] = useState<Task | null>(null);
  const [edit, setEdit] = useState({ status: "todo", progress: 0, comment: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!organizationId) { setLoading(false); return; }
    setLoadError(null);
    const supabase = createClient();
    const [t, p, m] = await Promise.all([
      supabase.from("tasks")
        .select("id, project_id, title, description, status, priority, progress, start_date, due_date, assignee_id, projects(name)")
        .eq("organization_id", organizationId).is("deleted_at", null).order("due_date", { ascending: true, nullsFirst: false }).limit(300),
      supabase.from("projects").select("id, name").eq("organization_id", organizationId).is("deleted_at", null).order("name"),
      supabase.from("organization_members").select("user_id, role, profiles(full_name, email)")
        .eq("organization_id", organizationId).eq("status", "active").neq("role", "client"),
    ]);
    if (t.error) setLoadError("Impossible de charger les tâches.");
    setTasks((t.data ?? []) as unknown as Task[]);
    setProjects((p.data ?? []) as Project[]);
    setMembers(((m.data ?? []) as unknown as { user_id: string; profiles: { full_name: string | null; email: string | null } | null }[])
      .map((r) => ({ user_id: r.user_id, label: r.profiles?.full_name || r.profiles?.email || "Membre" })));
    setLoading(false);
  }, [organizationId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  const nameOf = useMemo(() => new Map(members.map((m) => [m.user_id, m.label])), [members]);
  const filtered = useMemo(
    () => tasks.filter((t) => (fProject === "all" || t.project_id === fProject) && (fStatus === "all" || t.status === fStatus)),
    [tasks, fProject, fStatus]
  );
  const timeline: TimelineTask[] = filtered.map((t) => ({
    id: t.id, title: t.title, status: t.status, progress: t.progress, due_date: t.due_date,
    assignee: t.assignee_id ? nameOf.get(t.assignee_id) ?? null : null,
    project: fProject === "all" ? t.projects?.name ?? null : null,
  }));
  const done = tasks.filter((t) => t.status === "done").length;
  const global = tasks.length ? Math.round(tasks.reduce((s, t) => s + (t.status === "done" ? 100 : t.progress), 0) / tasks.length) : 0;

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!organizationId || !user) return;
    if (!form.project_id) return setError("Choisissez un chantier.");
    if (form.title.trim().length < 3) return setError("Le titre doit contenir au moins 3 caractères.");
    if (form.start_date && form.due_date && form.due_date < form.start_date) return setError("L'échéance doit être après le début.");
    setSaving(true);
    const { error: err } = await createClient().from("tasks").insert({
      organization_id: organizationId, project_id: form.project_id, title: form.title.trim(),
      description: form.description.trim() || null, priority: form.priority, status: "todo", progress: 0,
      start_date: form.start_date || null, due_date: form.due_date || null,
      assignee_id: form.assignee_id || null, created_by: user.id,
    });
    setSaving(false);
    if (err) return setError(friendlyError(err.code, err.message));
    setCreateOpen(false);
    setForm({ project_id: "", title: "", description: "", priority: "medium", start_date: "", due_date: "", assignee_id: "" });
    load();
  }

  function openEdit(t: Task) {
    setEditing(t);
    setEdit({ status: t.status, progress: t.progress, comment: "" });
    setError(null);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !organizationId || !user) return;
    setSaving(true);
    setError(null);
    const status = edit.status as TaskStatus;
    const progress = status === "done" ? 100 : Math.max(0, Math.min(100, Number(edit.progress)));
    const supabase = createClient();
    const { error: err } = await supabase.from("tasks")
      .update({ status, progress, completed_at: status === "done" ? new Date().toISOString() : null })
      .eq("id", editing.id);
    if (err) { setSaving(false); return setError(friendlyError(err.code, err.message)); }
    // historique de l'évolution (alimente le suivi d'avancement)
    await supabase.from("task_updates").insert({
      task_id: editing.id, organization_id: organizationId, progress, comment: edit.comment.trim() || null, author_id: user.id,
    });
    setSaving(false);
    setEditing(null);
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ClipboardList} title={title} description={description}
        action={<Button variant="accent" onClick={() => { setError(null); setCreateOpen(true); }}><Plus className="h-4 w-4" />Nouvelle tâche</Button>}
      />

      {tasks.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">Tâches</p><p className="font-heading text-2xl font-bold text-primary-900">{tasks.length}</p></CardContent></Card>
          <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">Terminées</p><p className="font-heading text-2xl font-bold text-emerald-600">{done}</p></CardContent></Card>
          <Card><CardContent className="py-4"><p className="text-xs text-muted-foreground">Avancement global</p>
            <p className="font-heading text-2xl font-bold text-accent-600">{global} %</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent-500" style={{ width: `${global}%` }} /></div></CardContent></Card>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <select aria-label="Filtrer par chantier" className={selectCls + " sm:max-w-xs"} value={fProject} onChange={(e) => setFProject(e.target.value)}>
          <option value="all">Tous les chantiers</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select aria-label="Filtrer par état" className={selectCls + " sm:max-w-[200px]"} value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="all">Tous les états</option>
          {Object.entries(TASK_STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <div className="flex gap-1 rounded-lg bg-muted p-1 sm:ml-auto" role="tablist">
          <button role="tab" aria-selected={view === "graph"} onClick={() => setView("graph")} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === "graph" ? "bg-card shadow-sm" : "text-muted-foreground"}`}><Route className="h-4 w-4" />Graphe</button>
          <button role="tab" aria-selected={view === "list"} onClick={() => setView("list")} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === "list" ? "bg-card shadow-sm" : "text-muted-foreground"}`}><ListChecks className="h-4 w-4" />Liste</button>
        </div>
      </div>

      {loading && <p className="animate-pulse text-center text-muted-foreground" role="status">Chargement…</p>}
      {loadError && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{loadError}</div>}

      {!loading && filtered.length === 0 && (
        <EmptyState icon={ClipboardList} title={tasks.length ? "Aucune tâche pour ce filtre" : "Aucune tâche pour l'instant"}
          description={tasks.length ? "Changez de chantier ou d'état." : "Créez la première tâche pour voir l'évolution du chantier se dessiner."}
          action={!tasks.length ? <Button variant="accent" onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />Nouvelle tâche</Button> : undefined} />
      )}

      {!loading && filtered.length > 0 && view === "graph" && <TaskTimeline tasks={timeline} />}

      {!loading && filtered.length > 0 && view === "list" && (
        <div className="grid gap-3">
          {filtered.map((t) => (
            <Card key={t.id}>
              <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{t.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.projects?.name}{t.due_date ? ` · échéance ${new Date(t.due_date).toLocaleDateString("fr-FR")}` : ""}
                    {t.assignee_id && nameOf.get(t.assignee_id) ? ` · ${nameOf.get(t.assignee_id)}` : ""}
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent-500" style={{ width: `${t.progress}%` }} /></div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{TASK_PRIORITY_LABELS[t.priority]}</Badge>
                  <Badge variant={STATUS_VARIANT[t.status]}>{TASK_STATUS_LABELS[t.status]}</Badge>
                  <Button size="sm" variant="outline" onClick={() => openEdit(t)}><Pencil className="h-3.5 w-3.5" />Mettre à jour</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Mise à jour rapide depuis le graphe aussi */}
      {view === "graph" && filtered.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {filtered.slice(0, 12).map((t) => (
            <Button key={t.id} size="sm" variant="outline" onClick={() => openEdit(t)} className="max-w-[220px]"><Pencil className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{t.title}</span></Button>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nouvelle tâche</DialogTitle></DialogHeader>
          <form onSubmit={createTask} className="space-y-4">
            {error && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</div>}
            <div className="space-y-2"><Label htmlFor="t-project">Chantier *</Label>
              <select id="t-project" className={selectCls} value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} required>
                <option value="">— Choisir —</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {projects.length === 0 && <p className="text-xs text-muted-foreground">Aucun chantier disponible : créez-en un ou demandez votre affectation.</p>}</div>
            <div className="space-y-2"><Label htmlFor="t-title">Titre *</Label>
              <Input id="t-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Coulage de la dalle" maxLength={200} required /></div>
            <div className="space-y-2"><Label htmlFor="t-desc">Description</Label>
              <Textarea id="t-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} maxLength={2000} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="t-start">Début</Label><Input id="t-start" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="t-due">Échéance</Label><Input id="t-due" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
              <div className="space-y-2"><Label htmlFor="t-prio">Priorité</Label>
                <select id="t-prio" className={selectCls} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                  {Object.entries(TASK_PRIORITY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div className="space-y-2"><Label htmlFor="t-assignee">Responsable</Label>
                <select id="t-assignee" className={selectCls} value={form.assignee_id} onChange={(e) => setForm({ ...form, assignee_id: e.target.value })}>
                  <option value="">— Non assigné —</option>{members.map((m) => <option key={m.user_id} value={m.user_id}>{m.label}</option>)}</select></div>
            </div>
            <DialogFooter><Button type="submit" variant="accent" disabled={saving}>{saving ? "Enregistrement…" : "Créer la tâche"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Mettre à jour la tâche</DialogTitle></DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <p className="text-sm font-medium">{editing?.title}</p>
            {error && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</div>}
            <div className="space-y-2"><Label htmlFor="e-status">État</Label>
              <select id="e-status" className={selectCls} value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                {Object.entries(TASK_STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <div className="space-y-2"><Label htmlFor="e-prog">Avancement : {edit.status === "done" ? 100 : edit.progress} %</Label>
              <input id="e-prog" type="range" min={0} max={100} step={5} className="w-full accent-[var(--color-accent-500)]" disabled={edit.status === "done"}
                value={edit.status === "done" ? 100 : edit.progress} onChange={(e) => setEdit({ ...edit, progress: Number(e.target.value) })} /></div>
            <div className="space-y-2"><Label htmlFor="e-comment">Commentaire</Label>
              <Textarea id="e-comment" rows={2} maxLength={1000} value={edit.comment} onChange={(e) => setEdit({ ...edit, comment: e.target.value })} placeholder="Ce qui a été fait, ce qui bloque…" /></div>
            <DialogFooter><Button type="submit" variant="accent" disabled={saving}>{saving ? "Enregistrement…" : "Enregistrer"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
