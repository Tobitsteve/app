"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Camera, Eye, EyeOff, Megaphone, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/shared/page-header";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { errorCls, fmtDate } from "@/lib/ui";

type Update = { id: string; title: string | null; content: string | null; progress: number | null; is_published: boolean; created_at: string };
type Media = { id: string; file_path: string; caption: string | null; is_published: boolean };
type Report = { id: string; report_type: string; period_start: string; summary: string; status: string };

/** Contrôle de ce que le client voit : rien n'est visible tant que ce n'est pas publié. */
export default function PublicationPage() {
  const { id } = useParams<{ id: string }>();
  const { organizationId, user, isPatron } = useUser();
  const [project, setProject] = useState<string>("");
  const [updates, setUpdates] = useState<Update[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [form, setForm] = useState({ title: "", content: "", progress: "", publish: true });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const s = createClient();
    const [p, u, m, r] = await Promise.all([
      s.from("projects").select("name").eq("id", id).maybeSingle(),
      s.from("project_updates").select("id, title, content, progress, is_published, created_at").eq("project_id", id).order("created_at", { ascending: false }).limit(30),
      s.from("project_media").select("id, file_path, caption, is_published").eq("project_id", id).order("created_at", { ascending: false }).limit(40),
      s.from("project_reports").select("id, report_type, period_start, summary, status").eq("project_id", id).is("deleted_at", null).order("period_start", { ascending: false }).limit(20),
    ]);
    setProject((p.data as { name?: string } | null)?.name ?? "");
    setUpdates((u.data ?? []) as Update[]); setMedia((m.data ?? []) as Media[]); setReports((r.data ?? []) as Report[]);
  }, [id]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  const rpcErr = (e: { message: string }) => (e.message.includes("forbidden") || e.message.includes("not allowed") ? "Publication réservée au patron (ou autorisée par délégation)." : "Action impossible.");

  async function toggle(table: "project_updates" | "project_media" | "published_reports", rowId: string, publish: boolean) {
    setError(null);
    const { error: err } = await createClient().rpc("set_publication", { p_table: table, p_id: rowId, p_publish: publish });
    if (err) return setError(rpcErr(err));
    load();
  }

  async function addUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setMsg(null);
    if (!organizationId || !user || form.title.trim().length < 3) return setError("Ajoutez un titre (3 caractères minimum).");
    const progress = form.progress === "" ? null : Math.max(0, Math.min(100, Number(form.progress)));
    const s = createClient();
    const { data, error: err } = await s.from("project_updates").insert({
      organization_id: organizationId, project_id: id, author_id: user.id, title: form.title.trim(), content: form.content.trim() || null, progress,
    }).select("id").single();
    if (err || !data) return setError("Création impossible.");
    if (form.publish) {
      const { error: pe } = await s.rpc("set_publication", { p_table: "project_updates", p_id: data.id, p_publish: true });
      if (pe) setError(rpcErr(pe));
    }
    setForm({ title: "", content: "", progress: "", publish: true });
    setMsg("Mise à jour enregistrée.");
    load();
  }

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !organizationId || !user) return;
    const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4" } as Record<string, string>)[file.type];
    if (!ext || file.size > 10 * 1024 * 1024) return setError("Formats acceptés : JPG, PNG, WebP, MP4 (10 Mo maximum).");
    const path = `${organizationId}/${id}/photos/${crypto.randomUUID()}.${ext}`;
    const s = createClient();
    const { error: ue } = await s.storage.from("buildtrack-files").upload(path, file, { contentType: file.type, upsert: false });
    if (ue) return setError("Envoi impossible (droits ou taille).");
    const { error: de } = await s.from("project_media").insert({
      organization_id: organizationId, project_id: id, uploaded_by: user.id, file_path: path, file_name: file.name.slice(0, 200),
      media_type: ext === "mp4" ? "video" : "photo",
    });
    if (de) return setError("Fichier envoyé mais non enregistré.");
    load();
  }

  async function publishReport(reportId: string) {
    setError(null); setMsg(null);
    const { error: err } = await createClient().rpc("publish_project_report", { p_report: reportId });
    if (err) return setError(rpcErr(err));
    setMsg("Rapport publié au client (sans les obstacles internes).");
  }

  const PubBtn = ({ on, onClick }: { on: boolean; onClick: () => void }) => (
    <Button size="sm" variant={on ? "outline" : "accent"} onClick={onClick}>{on ? <><EyeOff className="h-3.5 w-3.5" />Dépublier</> : <><Eye className="h-3.5 w-3.5" />Publier</>}</Button>
  );

  return (
    <div className="space-y-6">
      <Link href={`/projects/${id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />Retour au chantier</Link>
      <PageHeader icon={Megaphone} title="Espace client" description={`Ce que le client de « ${project} » peut voir. Rien n'est visible sans publication.`} />
      {error && <div className={errorCls} role="alert">{error}</div>}
      {msg && <div className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{msg}</div>}

      <Card><CardHeader><CardTitle className="text-lg">Nouvelle mise à jour</CardTitle></CardHeader><CardContent>
        <form onSubmit={addUpdate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
            <div className="space-y-2"><Label htmlFor="u-t">Titre *</Label><Input id="u-t" value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Dalle du rez-de-chaussée coulée" /></div>
            <div className="space-y-2"><Label htmlFor="u-p">Avancement %</Label><Input id="u-p" inputMode="numeric" value={form.progress} onChange={(e) => setForm({ ...form, progress: e.target.value.replace(/\D/g, "").slice(0, 3) })} /></div>
          </div>
          <div className="space-y-2"><Label htmlFor="u-c">Message</Label><Textarea id="u-c" rows={3} maxLength={3000} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.publish} onChange={(e) => setForm({ ...form, publish: e.target.checked })} />Publier tout de suite au client</label>
            <Button type="submit" variant="accent"><Send className="h-4 w-4" />Enregistrer</Button>
          </div>
        </form></CardContent></Card>

      <Card><CardHeader><CardTitle className="text-lg">Mises à jour</CardTitle></CardHeader><CardContent className="space-y-2">
        {updates.length === 0 && <p className="text-sm text-muted-foreground">Aucune mise à jour.</p>}
        {updates.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
            <div className="min-w-0"><p className="font-medium">{u.title}{u.progress != null ? ` · ${u.progress} %` : ""}</p><p className="text-xs text-muted-foreground">{fmtDate(u.created_at)}</p></div>
            <div className="flex items-center gap-2"><Badge variant={u.is_published ? "success" : "secondary"}>{u.is_published ? "Visible client" : "Interne"}</Badge><PubBtn on={u.is_published} onClick={() => toggle("project_updates", u.id, !u.is_published)} /></div>
          </div>
        ))}</CardContent></Card>

      <Card><CardHeader className="flex-row items-center justify-between"><CardTitle className="text-lg">Photos & vidéos</CardTitle>
        <><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4" className="hidden" onChange={upload} /><Button size="sm" variant="outline" onClick={() => fileRef.current?.click()}><Camera className="h-4 w-4" />Ajouter</Button></></CardHeader>
        <CardContent className="space-y-2">
          {media.length === 0 && <p className="text-sm text-muted-foreground">Aucun média.</p>}
          {media.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
              <span className="min-w-0 truncate">{m.file_path.split("/").pop()}</span>
              <div className="flex items-center gap-2"><Badge variant={m.is_published ? "success" : "secondary"}>{m.is_published ? "Visible client" : "Interne"}</Badge><PubBtn on={m.is_published} onClick={() => toggle("project_media", m.id, !m.is_published)} /></div>
            </div>
          ))}</CardContent></Card>

      <Card><CardHeader><CardTitle className="text-lg">Rapports du chef de chantier</CardTitle></CardHeader><CardContent className="space-y-2">
        {reports.length === 0 && <p className="text-sm text-muted-foreground">Aucun rapport.</p>}
        {reports.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
            <div className="min-w-0"><p className="font-medium">Rapport {r.report_type} du {fmtDate(r.period_start)}</p><p className="line-clamp-1 text-xs text-muted-foreground">{r.summary}</p></div>
            <Button size="sm" variant="accent" onClick={() => publishReport(r.id)}>Publier au client</Button>
          </div>
        ))}
        {!isPatron && <p className="text-xs text-muted-foreground">La publication est réservée au patron, sauf délégation.</p>}</CardContent></Card>
    </div>
  );
}
