"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { TaskTimeline, type TimelineTask } from "@/components/tasks/task-timeline";
import { createClient } from "@/lib/supabase/client";

type Row = { id: string; title: string; status: string; progress: number; due_date: string | null; assignee: { full_name: string | null } | null };

/** Onglet « Travaux » d'un chantier : graphe d'évolution + avancement global. */
export function ProjectTimeline({ projectId }: { projectId: string }) {
  const [tasks, setTasks] = useState<TimelineTask[] | null>(null);

  useEffect(() => {
    createClient().from("tasks").select("id, title, status, progress, due_date, assignee:assignee_id(full_name)")
      .eq("project_id", projectId).is("deleted_at", null).order("due_date", { ascending: true, nullsFirst: false }).limit(60)
      .then(({ data }) => setTasks(((data ?? []) as unknown as Row[]).map((t) => ({
        id: t.id, title: t.title, status: t.status, progress: t.progress, due_date: t.due_date, assignee: t.assignee?.full_name ?? null,
      }))));
  }, [projectId]);

  if (!tasks) return <p className="animate-pulse text-sm text-muted-foreground" role="status">Chargement…</p>;
  if (tasks.length === 0)
    return <EmptyState icon={ClipboardList} title="Aucune tâche sur ce chantier" description="Créez des tâches pour voir l'évolution du chantier se dessiner."
      action={<Link href="/tasks"><Button variant="accent">Aller aux tâches</Button></Link>} />;

  const global = Math.round(tasks.reduce((s, t) => s + (t.status === "done" ? 100 : t.progress), 0) / tasks.length);
  const done = tasks.filter((t) => t.status === "done").length;
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1.5 flex justify-between text-sm"><span>{done} / {tasks.length} tâches terminées</span><strong>{global} %</strong></div>
        <div className="h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent-500" style={{ width: `${global}%` }} /></div>
      </div>
      <TaskTimeline tasks={tasks.slice(0, 12)} />
      {tasks.length > 12 && <p className="text-center text-xs text-muted-foreground">Les 12 prochaines échéances sont affichées. <Link className="underline" href="/tasks">Voir toutes les tâches</Link></p>}
    </div>
  );
}
