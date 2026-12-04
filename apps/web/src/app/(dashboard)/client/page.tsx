"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, Camera, FileText, MessageSquare, TrendingUp, HardHat } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { useClientProjects } from "@/components/client/use-client-projects";
import { NoProject } from "@/components/client/project-picker";
import { createClient } from "@/lib/supabase/client";
import { fmtDate } from "@/lib/ui";
import { PROJECT_STATUS_LABELS } from "@/constants/statuses";

export default function ClientHome() {
  const { projects, loading, error } = useClientProjects();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    createClient().from("client_notifications").select("id", { count: "exact", head: true }).eq("is_read", false)
      .then(({ count }) => setUnread(count ?? 0));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader icon={HardHat} title="Mon chantier" description="L'avancement de votre projet, mis à jour par votre entreprise" />
      {loading && <p className="animate-pulse text-muted-foreground" role="status">Chargement…</p>}
      {error && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</div>}
      {!loading && projects.length === 0 && !error && <NoProject />}

      <div className="grid gap-4 md:grid-cols-2">
        {projects.map((p) => (
          <Card key={p.id} className="card-lift">
            <CardContent className="space-y-4 py-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-heading text-lg font-bold text-primary-900">{p.name}</h2>
                  <p className="text-sm text-muted-foreground">{p.organization_name}{p.location ? ` · ${p.location}` : ""}</p>
                </div>
                <Badge variant={p.status === "active" ? "success" : "secondary"}>{PROJECT_STATUS_LABELS[p.status as keyof typeof PROJECT_STATUS_LABELS] ?? p.status}</Badge>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between text-sm"><span className="text-muted-foreground">Avancement communiqué</span><strong>{p.progress ?? 0} %</strong></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent-500" style={{ width: `${p.progress ?? 0}%` }} /></div>
              </div>
              <p className="text-xs text-muted-foreground">Début {fmtDate(p.start_date)} · Fin prévue {fmtDate(p.planned_end_date)}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {projects.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: "/client/progression", label: "Progression", icon: TrendingUp },
            { href: "/client/medias", label: "Photos & vidéos", icon: Camera },
            { href: "/client/rapports", label: "Rapports", icon: FileText },
            { href: "/client/suggestions", label: "Mes suggestions", icon: MessageSquare },
          ].map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-3 rounded-xl border bg-card p-4 text-sm font-medium transition-colors hover:border-accent-300 hover:bg-accent">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white"><Icon className="h-4 w-4" /></span>{label}
            </Link>
          ))}
          <Link href="/client/notifications" className="flex items-center gap-3 rounded-xl border bg-card p-4 text-sm font-medium hover:border-accent-300 hover:bg-accent sm:col-span-2 lg:col-span-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-500 text-white"><Bell className="h-4 w-4" /></span>
            Notifications {unread > 0 && <Badge variant="accent">{unread} non lue{unread > 1 ? "s" : ""}</Badge>}
          </Link>
        </div>
      )}
    </div>
  );
}
