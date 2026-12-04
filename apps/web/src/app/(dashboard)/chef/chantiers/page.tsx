"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FolderKanban } from "lucide-react";
import { useUser } from "@/contexts/UserContext";
import { createClient } from "@/lib/supabase/client";

type Project = { id: string; name: string; status: string; location?: string | null; start_date?: string | null; planned_end_date?: string | null };

export default function ChefChantiers() {
  const { assignedProjectIds } = useUser();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      let query = supabase.from("projects").select("*");
      if (assignedProjectIds && assignedProjectIds.length > 0) {
        query = query.in("id", assignedProjectIds);
      }
      const { data } = await query;
      setProjects((data as Project[]) || []);
      setLoading(false);
    }
    load();
  }, [assignedProjectIds]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
          <FolderKanban className="h-5 w-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Mes chantiers</h1>
          <p className="text-sm text-muted-foreground">Chantiers qui vous sont assignés</p>
        </div>
      </div>
      {loading ? <p className="text-muted-foreground">Chargement...</p> : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <Card key={p.id}>
              <CardHeader><CardTitle>{p.name}</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {p.location && <p className="text-muted-foreground">📍 {p.location}</p>}
                <Badge variant="outline">{p.status}</Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
