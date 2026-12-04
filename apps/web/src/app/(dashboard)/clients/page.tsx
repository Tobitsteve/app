"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Mail, Users, MessageSquare, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { selectCls, errorCls, fmtDate } from "@/lib/ui";
import { inviteClient, revokeClient, revokeInvitation } from "./actions";

type Link_ = { id: string; email: string | null; status: string; projects: { name: string } | null };
type Inv = { id: string; email: string; expires_at: string; projects: { name: string } | null };

const LINK_STATUS: Record<string, { label: string; variant: "success" | "warning" | "destructive" | "secondary" }> = {
  active: { label: "Actif", variant: "success" }, invited: { label: "Invité", variant: "warning" },
  suspended: { label: "Suspendu", variant: "secondary" }, revoked: { label: "Révoqué", variant: "destructive" },
};

export default function ClientsPage() {
  const { organizationId, isPatron } = useUser();
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [links, setLinks] = useState<Link_[]>([]);
  const [invs, setInvs] = useState<Inv[]>([]);
  const [form, setForm] = useState({ email: "", project_id: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; url?: string } | null>(null);

  const load = useCallback(async () => {
    if (!organizationId) return;
    const supabase = createClient();
    const [p, l, i] = await Promise.all([
      supabase.from("projects").select("id, name").eq("organization_id", organizationId).is("deleted_at", null).order("name"),
      supabase.from("project_clients").select("id, email, status, projects(name)").eq("organization_id", organizationId).order("created_at", { ascending: false }),
      supabase.from("project_client_invitations").select("id, email, expires_at, projects(name)").eq("organization_id", organizationId).eq("status", "pending").order("created_at", { ascending: false }),
    ]);
    setProjects((p.data ?? []) as { id: string; name: string }[]);
    setLinks((l.data ?? []) as unknown as Link_[]);
    setInvs((i.data ?? []) as unknown as Inv[]);
  }, [organizationId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setResult(null); setSaving(true);
    const fd = new FormData();
    fd.set("email", form.email); fd.set("project_id", form.project_id);
    const res = await inviteClient(fd);
    setSaving(false);
    if (!res.ok) return setError(res.error);
    setResult({ message: res.message, url: res.acceptUrl });
    setForm({ ...form, email: "" });
    load();
  }

  async function act(fn: (fd: FormData) => Promise<{ ok: boolean; error?: string }>, id: string, confirmMsg: string) {
    if (!window.confirm(confirmMsg)) return;
    const fd = new FormData(); fd.set("id", id);
    const r = await fn(fd);
    if (!r.ok) setError(r.error ?? "Action impossible");
    load();
  }

  if (!isPatron) return <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">Réservé au patron.</div>;

  return (
    <div className="space-y-6">
      <PageHeader icon={Users} title="Clients" description="Invitez un client sur un chantier précis. Il ne voit que ce que vous publiez."
        action={<Link href="/clients/retours"><Button variant="outline"><MessageSquare className="h-4 w-4" />Retours clients</Button></Link>} />

      <Card>
        <CardHeader><CardTitle className="text-lg">Inviter un client</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={invite} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-2"><Label htmlFor="c-p">Chantier *</Label>
              <select id="c-p" className={selectCls} value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })} required>
                <option value="">— Choisir —</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            <div className="space-y-2"><Label htmlFor="c-e">E-mail du client *</Label>
              <Input id="c-e" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="client@exemple.com" required /></div>
            <Button type="submit" variant="accent" disabled={saving}><Mail className="h-4 w-4" />{saving ? "Création…" : "Inviter"}</Button>
          </form>
          {error && <div className={errorCls + " mt-4"} role="alert">{error}</div>}
          {result && (
            <div className="mt-4 space-y-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm">
              <p className="text-emerald-800">{result.message}</p>
              {result.url && (
                <div className="flex gap-2"><Input readOnly value={result.url} onFocus={(e) => e.currentTarget.select()} />
                  <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(result.url!)}>Copier</Button></div>
              )}
              <p className="text-xs text-emerald-700">Ce lien est personnel, valable 14 jours, et ne fonctionne qu&apos;avec l&apos;adresse e-mail invitée. Il ne sera plus affiché.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {invs.length > 0 && (
        <Card><CardHeader><CardTitle className="text-lg">Invitations en attente</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {invs.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div><p className="font-medium">{i.email}</p><p className="text-xs text-muted-foreground">{i.projects?.name} · expire le {fmtDate(i.expires_at)}</p></div>
                <Button size="sm" variant="outline" onClick={() => act(revokeInvitation, i.id, "Annuler cette invitation ?")}>Annuler</Button>
              </div>
            ))}
          </CardContent></Card>
      )}

      <Card><CardHeader><CardTitle className="text-lg">Accès clients</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {links.length === 0 && <EmptyState icon={Users} title="Aucun client pour l'instant" description="Invitez votre premier client ci-dessus." />}
          {links.map((l) => {
            const st = LINK_STATUS[l.status] ?? LINK_STATUS.invited;
            return (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <div><p className="font-medium">{l.email}</p><p className="text-xs text-muted-foreground">{l.projects?.name}</p></div>
                <div className="flex items-center gap-2"><Badge variant={st.variant}>{st.label}</Badge>
                  {l.status === "active" && <Button size="sm" variant="outline" onClick={() => act(revokeClient, l.id, "Révoquer l'accès de ce client ? Il ne verra plus rien immédiatement.")}><Trash2 className="h-3.5 w-3.5" />Révoquer</Button>}
                </div>
              </div>
            );
          })}
        </CardContent></Card>
    </div>
  );
}
