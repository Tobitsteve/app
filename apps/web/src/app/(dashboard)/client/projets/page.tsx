"use client";

import { FolderKanban } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { useClientProjects } from "@/components/client/use-client-projects";
import { NoProject, ProjectPicker } from "@/components/client/project-picker";
import { fmtDate } from "@/lib/ui";

export default function ClientProjet() {
  const { projects, selected, setSelected, current, loading } = useClientProjects();
  return (
    <div className="space-y-6">
      <PageHeader icon={FolderKanban} title="Détails du chantier" description="Informations générales communiquées par l'entreprise" />
      <ProjectPicker projects={projects} value={selected} onChange={setSelected} />
      {loading && <p className="animate-pulse text-muted-foreground" role="status">Chargement…</p>}
      {!loading && !current && <NoProject />}
      {current && (
        <Card><CardContent className="grid gap-4 py-5 sm:grid-cols-2">
          {[["Chantier", current.name], ["Référence", current.code ?? "—"], ["Entreprise", current.organization_name ?? "—"], ["Lieu", current.location ?? "—"],
            ["Début", fmtDate(current.start_date)], ["Fin prévue", fmtDate(current.planned_end_date)]].map(([k, v]) => (
            <div key={k}><p className="text-xs uppercase tracking-wide text-muted-foreground">{k}</p><p className="font-medium">{v}</p></div>
          ))}
          {current.description && <div className="sm:col-span-2"><p className="text-xs uppercase tracking-wide text-muted-foreground">Description</p><p className="whitespace-pre-line">{current.description}</p></div>}
        </CardContent></Card>
      )}
    </div>
  );
}
