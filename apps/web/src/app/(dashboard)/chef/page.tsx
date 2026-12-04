"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FolderKanban,
  ClipboardList,
  Package,
  Users,
  Bell,
  ArrowRight,
  HardHat,
} from "lucide-react";
import { useUser } from "@/contexts/UserContext";
import { createClient } from "@/lib/supabase/client";

type Project = {
  id: string;
  name: string;
  status: string;
  progress?: number;
  location?: string | null;
};

export default function ChefDashboard() {
  const { user, assignedProjectIds, isChef } = useUser();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasksCount, setTasksCount] = useState(0);
  const stockAlerts = 0;
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();

      // Fetch assigned projects
      let query = supabase
        .from("projects")
        .select("id, name, status, location");

      if (assignedProjectIds && assignedProjectIds.length > 0) {
        query = query.in("id", assignedProjectIds);
      } else if (assignedProjectIds && assignedProjectIds.length === 0) {
        // No assigned projects
        setProjects([]);
        setLoading(false);
        return;
      }

      const { data } = await query;
      setProjects((data as Project[]) || []);

      // Fetch task count for this user
      if (user?.id) {
        const { count } = await supabase
          .from("tasks")
          .select("*", { count: "exact", head: true })
          .eq("assignee_id", user.id)
          .neq("status", "done");
        setTasksCount(count || 0);
      }

      setLoading(false);
    }
    if (isChef || true) load();
  }, [assignedProjectIds, user?.id, isChef]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-100">
          <HardHat className="h-5 w-5 text-primary-700" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">
            Bonjour, {user?.full_name || user?.email?.split("@")[0] || "Chef"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Voici vos chantiers et tâches du jour
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Mes chantiers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{projects.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Tâches en cours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tasksCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Alertes stock
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stockAlerts}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Rapports à faire
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <div className="grid gap-4 md:grid-cols-4">
        <Link href="/chef/taches">
          <Card className="card-lift cursor-pointer">
            <CardContent className="flex items-center gap-3 p-4">
              <ClipboardList className="h-5 w-5 text-purple-600" />
              <span className="text-sm font-medium">Mes tâches</span>
            </CardContent>
          </Card>
        </Link>
        <Link href="/chef/presences">
          <Card className="card-lift cursor-pointer">
            <CardContent className="flex items-center gap-3 p-4">
              <Users className="h-5 w-5 text-teal-600" />
              <span className="text-sm font-medium">Présences</span>
            </CardContent>
          </Card>
        </Link>
        <Link href="/chef/stock">
          <Card className="card-lift cursor-pointer">
            <CardContent className="flex items-center gap-3 p-4">
              <Package className="h-5 w-5 text-orange-600" />
              <span className="text-sm font-medium">Stock</span>
            </CardContent>
          </Card>
        </Link>
        <Link href="/chef/rapports">
          <Card className="card-lift cursor-pointer">
            <CardContent className="flex items-center gap-3 p-4">
              <Bell className="h-5 w-5 text-red-600" />
              <span className="text-sm font-medium">Rapports</span>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* My projects */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderKanban className="h-5 w-5" />
            Mes chantiers assignés
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground">Chargement...</p>
          ) : projects.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <FolderKanban className="mb-3 h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Aucun chantier assigné pour le moment.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {projects.map((p) => (
                <Link key={p.id} href={`/chef/chantiers/${p.id}`}>
                  <div className="flex items-center justify-between rounded-md border p-3 hover:bg-muted/50">
                    <div>
                      <p className="font-medium">{p.name}</p>
                      {p.location && (
                        <p className="text-xs text-muted-foreground">{p.location}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{p.status}</Badge>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}