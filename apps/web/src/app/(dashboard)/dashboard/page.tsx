"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Activity, AlertTriangle, ArrowRight, ArrowUpRight, Bell, Building2, ClipboardList, MessageSquare, Plus, TrendingDown, Wallet, Users, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";

type Stats = {
  projects: number; budget: number; spent: number; alerts: number; blocked: { id: string; title: string; projects: { name: string } | null }[];
  progress: { id: string; name: string; pct: number; tasks: number }[]; toReview: number; toDecide: number;
};
const fcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(Math.round(n)) + " FCFA";

export default function DashboardPage() {
  const { organizationId, user } = useUser();
  const [s, setS] = useState<Stats | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!organizationId || !user) return;
    async function load() {
      const sb = createClient();
      const [p, tx, n, blocked, tasks, rep, sug] = await Promise.all([
        sb.from("projects").select("id, name, budget_total, status").eq("organization_id", organizationId).is("deleted_at", null).eq("status", "active"),
        sb.from("financial_transactions").select("amount").eq("organization_id", organizationId).eq("type", "depense").in("status", ["approuve", "paye"]).is("deleted_at", null).limit(5000),
        sb.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user!.id).eq("is_read", false),
        sb.from("tasks").select("id, title, projects(name)").eq("organization_id", organizationId).eq("status", "blocked").is("deleted_at", null).limit(5),
        sb.from("tasks").select("project_id, progress, status").eq("organization_id", organizationId).is("deleted_at", null).neq("status", "cancelled").limit(2000),
        sb.from("project_reports").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).eq("status", "submitted"),
        sb.from("client_suggestions").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).in("status", ["soumise", "transmise_patron"]),
      ]);
      if (p.error) { setError(true); return; }
      const projects = (p.data ?? []) as { id: string; name: string; budget_total: number | null }[];
      const byProject = new Map<string, { sum: number; n: number }>();
      for (const t of (tasks.data ?? []) as { project_id: string; progress: number; status: string }[]) {
        const e = byProject.get(t.project_id) ?? { sum: 0, n: 0 };
        e.sum += t.status === "done" ? 100 : t.progress; e.n += 1; byProject.set(t.project_id, e);
      }
      setS({
        projects: projects.length,
        budget: projects.reduce((a, x) => a + Number(x.budget_total ?? 0), 0),
        spent: ((tx.data ?? []) as { amount: number }[]).reduce((a, x) => a + Number(x.amount), 0),
        alerts: n.count ?? 0,
        blocked: (blocked.data ?? []) as unknown as Stats["blocked"],
        progress: projects.map((x) => { const e = byProject.get(x.id); return { id: x.id, name: x.name, pct: e ? Math.round(e.sum / e.n) : 0, tasks: e?.n ?? 0 }; }),
        toReview: rep.count ?? 0, toDecide: sug.count ?? 0,
      });
    }
    load();
  }, [organizationId, user]);

  const kpis = [
    { title: "Chantiers actifs", value: s ? String(s.projects) : "…", icon: Building2, href: "/projects", tint: "bg-primary-50 text-primary-700", bar: "bg-primary-600" },
    { title: "Budget total", value: s ? fcfa(s.budget) : "…", icon: Wallet, href: "/finances", tint: "bg-emerald-50 text-emerald-700", bar: "bg-emerald-500" },
    { title: "Dépenses validées", value: s ? fcfa(s.spent) : "…", icon: TrendingDown, href: "/finances", tint: "bg-rose-50 text-rose-700", bar: "bg-rose-500" },
    { title: "Alertes non lues", value: s ? String(s.alerts) : "…", icon: Bell, href: "/alerts", tint: "bg-accent-50 text-accent-700", bar: "bg-accent-500" },
  ];

  return (
    <div className="space-y-8">
      <PageHeader title="Tableau de bord" description="Vue d'ensemble de votre activité" />
      {error && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">Impossible de charger les indicateurs.</div>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => { const Icon = k.icon; return (
          <Link key={k.title} href={k.href} className="group">
            <Card className="card-lift relative h-full cursor-pointer"><span className={`absolute inset-x-0 top-0 h-1 ${k.bar}`} />
              <CardHeader className="flex flex-row items-center justify-between pb-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">{k.title}</CardTitle>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${k.tint}`}><Icon className="h-5 w-5" /></div>
              </CardHeader>
              <CardContent className="flex items-end justify-between"><div className="font-heading text-2xl font-bold tracking-tight text-primary-900">{k.value}</div><ArrowUpRight className="h-4 w-4 text-muted-foreground group-hover:text-accent-600" /></CardContent>
            </Card>
          </Link>); })}
      </div>

      {s && (s.toReview > 0 || s.toDecide > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {s.toDecide > 0 && <Link href="/clients/retours" className="flex items-center gap-3 rounded-xl border border-accent-300 bg-accent-50 p-4 text-sm font-medium"><MessageSquare className="h-5 w-5 text-accent-600" />{s.toDecide} retour{s.toDecide > 1 ? "s" : ""} client à traiter<ArrowRight className="ml-auto h-4 w-4" /></Link>}
          {s.toReview > 0 && <Link href="/projects" className="flex items-center gap-3 rounded-xl border bg-card p-4 text-sm font-medium"><ClipboardList className="h-5 w-5 text-primary-600" />{s.toReview} rapport{s.toReview > 1 ? "s" : ""} de chantier à valider<ArrowRight className="ml-auto h-4 w-4" /></Link>}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between"><CardTitle className="flex items-center gap-2 text-lg"><Activity className="h-5 w-5 text-accent-600" />Avancement des chantiers</CardTitle>
            <Link href="/tasks"><Button variant="ghost" size="sm">Graphe des tâches<ArrowRight className="h-4 w-4" /></Button></Link></CardHeader>
          <CardContent>
            {s && s.progress.length === 0 ? (
              <EmptyState icon={Activity} title="Aucun chantier actif" description="Créez un chantier pour suivre son avancement ici."
                action={<Link href="/projects/new"><Button variant="accent"><Plus className="h-4 w-4" />Créer un chantier</Button></Link>} />
            ) : (
              <div className="space-y-4">
                {(s?.progress ?? []).map((p) => (
                  <Link key={p.id} href={`/projects/${p.id}`} className="block">
                    <div className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{p.name}</span><span className="text-muted-foreground">{p.pct} % · {p.tasks} tâche{p.tasks > 1 ? "s" : ""}</span></div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-accent-500" style={{ width: `${p.pct}%` }} /></div>
                  </Link>))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {s && s.blocked.length > 0 && (
            <Card className="border-rose-200"><CardHeader><CardTitle className="flex items-center gap-2 text-lg text-rose-700"><AlertTriangle className="h-5 w-5" />Tâches bloquées</CardTitle></CardHeader>
              <CardContent className="space-y-2">{s.blocked.map((t) => <p key={t.id} className="text-sm"><strong>{t.title}</strong><span className="text-muted-foreground"> · {t.projects?.name}</span></p>)}</CardContent></Card>
          )}
          <Card><CardHeader><CardTitle className="text-lg">Accès rapides</CardTitle></CardHeader>
            <CardContent className="grid gap-2">
              {[{ label: "Nouvelle dépense", href: "/finances/new-expense", icon: Wallet }, { label: "Ajouter une tâche", href: "/tasks", icon: ClipboardList }, { label: "Gérer les stocks", href: "/stocks", icon: Package }, { label: "Inviter un client", href: "/clients", icon: Users }].map(({ label, href, icon: Icon }) => (
                <Link key={label} href={href} className="group flex min-h-12 items-center gap-3 rounded-lg border bg-background px-3 text-sm font-medium transition-colors hover:border-accent-300 hover:bg-accent">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white"><Icon className="h-4 w-4" /></span>{label}
                  <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground group-hover:text-accent-600" /></Link>))}
            </CardContent></Card>
        </div>
      </div>
    </div>
  );
}
