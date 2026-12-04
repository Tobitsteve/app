"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/ui/input";
import { Plus, Search, FolderKanban } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PROJECT_STATUS_LABELS, type ProjectStatus } from "@/constants/statuses";

type Project = {
  id: string;
  name: string;
  code: string;
  client_name: string | null;
  status: ProjectStatus;
  start_date: string | null;
  planned_end_date: string | null;
  created_at: string;
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  useEffect(() => {
    async function loadProjects() {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("projects")
        .select("id, name, code, client_name, status, start_date, planned_end_date, created_at")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setProjects(data as Project[]);
      }
      setLoading(false);
    }
    loadProjects();
  }, []);

  const filtered = projects.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.code && p.code.toLowerCase().includes(search.toLowerCase()));
    const matchesStatus = filterStatus === "all" || p.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const statusColors: Record<string, string> = {
    draft: "secondary",
    active: "success",
    paused: "warning",
    completed: "info",
    archived: "outline",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <FolderKanban className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-primary-900">Mes chantiers</h1>
            <p className="text-sm text-muted-foreground">
              Gérez vos chantiers de construction
            </p>
          </div>
        </div>
        <Link href="/projects/new">
          <Button variant="accent">
            <Plus className="h-4 w-4" />
            Nouveau chantier
          </Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Rechercher un chantier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="h-10 rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="all">Tous les statuts</option>
          <option value="draft">Brouillon</option>
          <option value="active">Actif</option>
          <option value="paused">En pause</option>
          <option value="completed">Terminé</option>
          <option value="archived">Archivé</option>
        </select>
      </div>

      {/* Project list */}
      {loading ? (
        <div className="animate-pulse text-center text-muted-foreground" role="status">Chargement…</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={search || filterStatus !== "all" ? "Aucun chantier trouvé" : "Aucun chantier pour l'instant"}
          description={
            search || filterStatus !== "all"
              ? "Essayez un autre mot-clé ou un autre statut."
              : "Créez votre premier chantier pour commencer le suivi."
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => (
            <Link key={project.id} href={`/projects/${project.id}`}>
              <Card className="card-lift h-full">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg">{project.name}</CardTitle>
                    <Badge variant={statusColors[project.status] as "secondary" | "success" | "warning" | "info" | "outline"}>
                      {PROJECT_STATUS_LABELS[project.status]}
                    </Badge>
                  </div>
                  {project.code && (
                    <p className="text-xs text-muted-foreground">{project.code}</p>
                  )}
                </CardHeader>
                <CardContent>
                  {project.client_name && (
                    <p className="text-sm">Client : {project.client_name}</p>
                  )}
                  {project.start_date && (
                    <p className="text-xs text-muted-foreground">
                      Du {new Date(project.start_date).toLocaleDateString("fr-FR")}
                      {project.planned_end_date &&
                        ` au ${new Date(project.planned_end_date).toLocaleDateString("fr-FR")}`}
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}