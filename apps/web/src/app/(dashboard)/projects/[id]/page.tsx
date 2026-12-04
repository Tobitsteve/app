"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Megaphone } from "lucide-react";
import { ProjectTimeline } from "@/components/tasks/project-timeline";
import { ProjectManage } from "@/components/tasks/project-manage";
import { ProjectReportsTab, ProjectTeamTab, ProjectExpensesTab, ProjectStockTab, ProjectPhotos } from "@/components/tasks/project-supervision";
import { useUser } from "@/contexts/UserContext";
import { createClient } from "@/lib/supabase/client";
import { PROJECT_STATUS_LABELS } from "@/constants/statuses";

type Project = {
  id: string;
  name: string;
  code: string | null;
  client_name: string | null;
  description: string | null;
  location: string | null;
  status: string;
  start_date: string | null;
  planned_end_date: string | null;
  actual_end_date: string | null;
  created_at: string;
  organization_id: string;
  budget_total: number | null;
  conducteur_id: string | null;
};

export default function ProjectDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const { isPatron } = useUser();

  useEffect(() => {
    async function loadProject() {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .single();

      if (!error && data) {
        setProject(data as Project);
      }
      setLoading(false);
    }
    loadProject();
  }, [id, reload]);

  if (loading) {
    return <div className="animate-pulse text-center text-muted-foreground" role="status">Chargement…</div>;
  }

  if (!project) {
    return (
      <div className="text-center">
        <p className="text-muted-foreground">Chantier non trouvé</p>
        <Link href="/projects">
          <Button variant="outline" className="mt-4">
            Retour aux chantiers
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-4">
          <Link href="/projects">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-primary-900">{project.name}</h1>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {project.code && <span>{project.code}</span>}
              {project.client_name && <span>• {project.client_name}</span>}
              <Badge variant="outline">
                {PROJECT_STATUS_LABELS[project.status as keyof typeof PROJECT_STATUS_LABELS]}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
        {isPatron && <ProjectManage project={project} onSaved={() => setReload((r) => r + 1)} />}
        <Link href={`/projects/${project.id}/publication`}>
          <Button variant="outline" size="sm">
            <Megaphone className="h-4 w-4" />
            Espace client
          </Button>
        </Link>
        </div>
      </div>

      {/* Info cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Localisation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{project.location || "Non renseignée"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Période
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">
              {project.start_date
                ? new Date(project.start_date).toLocaleDateString("fr-FR")
                : "—"}
              {" → "}
              {project.planned_end_date
                ? new Date(project.planned_end_date).toLocaleDateString("fr-FR")
                : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Description
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{project.description || "Aucune description"}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList className="grid w-full grid-cols-4 lg:grid-cols-8">
          <TabsTrigger value="overview">Vue d&apos;ensemble</TabsTrigger>
          <TabsTrigger value="budget">Budget</TabsTrigger>
          <TabsTrigger value="expenses">Dépenses</TabsTrigger>
          <TabsTrigger value="stocks">Stocks</TabsTrigger>
          <TabsTrigger value="personnel">Personnel</TabsTrigger>
          <TabsTrigger value="tasks">Travaux</TabsTrigger>
          <TabsTrigger value="documents">Rapports</TabsTrigger>
          <TabsTrigger value="history">Historique</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Vue d&apos;ensemble</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Le tableau de bord du chantier sera affiché ici.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="budget" className="mt-4">
          <ProjectExpensesTab projectId={project.id} budget={Number(project.budget_total ?? 0)} />
        </TabsContent>

        <TabsContent value="expenses" className="mt-4">
          <ProjectExpensesTab projectId={project.id} budget={Number(project.budget_total ?? 0)} />
        </TabsContent>

        <TabsContent value="stocks" className="mt-4">
          <ProjectStockTab projectId={project.id} />
        </TabsContent>

        <TabsContent value="personnel" className="mt-4">
          <ProjectTeamTab projectId={project.id} />
        </TabsContent>

        <TabsContent value="tasks" className="mt-4">
          <ProjectTimeline projectId={project.id} />
        </TabsContent>

        <TabsContent value="documents" className="mt-4">
          <ProjectReportsTab projectId={project.id} />
          <ProjectPhotos projectId={project.id} />
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Historique</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Journal d&apos;audit du chantier.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}