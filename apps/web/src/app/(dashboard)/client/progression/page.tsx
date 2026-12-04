"use client";

import { useEffect, useState } from "react";
import { TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TaskTimeline, type TimelineTask } from "@/components/tasks/task-timeline";
import { useClientProjects } from "@/components/client/use-client-projects";
import { NoProject, ProjectPicker } from "@/components/client/project-picker";
import { createClient } from "@/lib/supabase/client";
import { fmtDate } from "@/lib/ui";

type Update = { id: string; title: string | null; content: string | null; milestone: string | null; progress: number | null; published_at: string | null; created_at: string };

export default function ClientProgression() {
  const { projects, selected, setSelected, current, loading } = useClientProjects();
  const [updates, setUpdates] = useState<Update[]>([]);

  useEffect(() => {
    if (!selected) return;
    createClient().from("project_updates").select("id, title, content, milestone, progress, published_at, created_at")
      .eq("project_id", selected).order("published_at", { ascending: false }).limit(60)
      .then(({ data }) => setUpdates((data ?? []) as Update[]));
  }, [selected]);

  const steps: TimelineTask[] = [...updates].reverse().slice(-12).map((u) => ({
    id: u.id, title: u.milestone || u.title || "Mise à jour", status: "done", progress: u.progress ?? 0,
    due_date: (u.published_at ?? u.created_at).slice(0, 10),
  }));

  return (
    <div className="space-y-6">
      <PageHeader icon={TrendingUp} title="Progression" description="Les étapes communiquées par l'entreprise" />
      <ProjectPicker projects={projects} value={selected} onChange={setSelected} />
      {!loading && !current && <NoProject />}
      {current && (
        <div>
          <div className="mb-1.5 flex justify-between text-sm"><span>Avancement</span><strong>{current.progress ?? 0} %</strong></div>
          <div className="h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent-500" style={{ width: `${current.progress ?? 0}%` }} /></div>
        </div>
      )}
      {current && updates.length === 0 && <EmptyState icon={TrendingUp} title="Aucune étape publiée pour l'instant" description="Vous serez notifié dès que l'entreprise publiera une mise à jour." />}
      {steps.length > 0 && <TaskTimeline tasks={steps} />}
      <div className="space-y-3">
        {updates.map((u) => (
          <div key={u.id} className="rounded-xl border bg-card p-4">
            <div className="flex justify-between gap-3"><p className="font-medium">{u.title || u.milestone || "Mise à jour"}</p><span className="text-xs text-muted-foreground">{fmtDate(u.published_at ?? u.created_at)}</span></div>
            {u.content && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{u.content}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
