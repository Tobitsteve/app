"use client";

import { useEffect, useState } from "react";
import { FileText, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { useClientProjects } from "@/components/client/use-client-projects";
import { NoProject, ProjectPicker } from "@/components/client/project-picker";
import { createClient } from "@/lib/supabase/client";
import { fmtDate } from "@/lib/ui";

type Report = { id: string; title: string; content: string | null; file_path: string | null; period_start: string | null; period_end: string | null; published_at: string | null };

export default function ClientRapports() {
  const { projects, selected, setSelected, current, loading } = useClientProjects();
  const [reports, setReports] = useState<Report[]>([]);

  useEffect(() => {
    if (!selected) return;
    createClient().from("published_reports").select("id, title, content, file_path, period_start, period_end, published_at")
      .eq("project_id", selected).order("published_at", { ascending: false }).limit(50)
      .then(({ data }) => setReports((data ?? []) as Report[]));
  }, [selected]);

  async function download(path: string) {
    const { data } = await createClient().storage.from("buildtrack-files").createSignedUrl(path, 120);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={FileText} title="Rapports publiés" description="Les comptes rendus transmis par l'entreprise" />
      <ProjectPicker projects={projects} value={selected} onChange={setSelected} />
      {!loading && !current && <NoProject />}
      {current && reports.length === 0 && <EmptyState icon={FileText} title="Aucun rapport publié" description="Les rapports apparaîtront ici dès leur publication." />}
      <div className="space-y-3">
        {reports.map((r) => (
          <article key={r.id} className="rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="font-heading font-semibold text-primary-900">{r.title}</h2>
              <span className="text-xs text-muted-foreground">{fmtDate(r.published_at)}</span>
            </div>
            {r.period_start && <p className="text-xs text-muted-foreground">Période : {fmtDate(r.period_start)} → {fmtDate(r.period_end)}</p>}
            {r.content && <p className="mt-2 whitespace-pre-line text-sm">{r.content}</p>}
            {r.file_path && <Button size="sm" variant="outline" className="mt-3" onClick={() => download(r.file_path!)}><Download className="h-3.5 w-3.5" />Télécharger le document</Button>}
          </article>
        ))}
      </div>
    </div>
  );
}
