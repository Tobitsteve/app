"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { useClientProjects } from "@/components/client/use-client-projects";
import { NoProject } from "@/components/client/project-picker";
import { createClient } from "@/lib/supabase/client";
import { selectCls, errorCls, fmtDate } from "@/lib/ui";

const TYPE_LABELS: Record<string, string> = { suggestion: "Suggestion", observation: "Observation", question: "Question", avis: "Avis" };
export const SUGGESTION_STATUS: Record<string, { label: string; variant: "secondary" | "info" | "warning" | "success" | "destructive" | "outline" }> = {
  soumise: { label: "Envoyée", variant: "secondary" },
  en_examen: { label: "En examen", variant: "info" },
  reponse_chef: { label: "Réponse reçue", variant: "info" },
  transmise_patron: { label: "Transmise à la direction", variant: "warning" },
  acceptee: { label: "Acceptée", variant: "success" },
  refusee: { label: "Refusée", variant: "destructive" },
  etude_complementaire: { label: "Étude en cours", variant: "warning" },
  cloturee: { label: "Clôturée", variant: "outline" },
};

type S = { id: string; project_id: string; type: string; category: string | null; title: string; content: string | null; status: string; decision_motif: string | null; response_to_client: string | null; created_at: string };

export default function ClientSuggestions() {
  const { projects, loading } = useClientProjects();
  const [items, setItems] = useState<S[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ project_id: "", type: "suggestion", category: "", title: "", content: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await createClient().from("client_my_suggestions").select("*").order("created_at", { ascending: false });
    setItems((data ?? []) as S[]);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { if (projects[0] && !form.project_id) setForm((f) => ({ ...f, project_id: projects[0].id })); }, [projects, form.project_id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.title.trim().length < 3) return setError("Le titre doit contenir au moins 3 caractères.");
    setSaving(true);
    const { error: err } = await createClient().rpc("submit_client_suggestion", {
      p_project: form.project_id, p_type: form.type, p_category: form.category || null, p_title: form.title, p_content: form.content || null,
    });
    setSaving(false);
    if (err) return setError(err.message.includes("rate_limited") ? "Trop de messages envoyés aujourd'hui. Réessayez demain." : "Envoi impossible. Vérifiez les informations.");
    setOpen(false);
    setForm((f) => ({ ...f, title: "", content: "", category: "" }));
    load();
  }

  const nameOf = (id: string) => projects.find((p) => p.id === id)?.name;

  return (
    <div className="space-y-6">
      <PageHeader icon={MessageSquare} title="Mes suggestions" description="Envoyez une suggestion, une observation ou une question. Rien ne change sur le chantier sans l'accord de la direction."
        action={projects.length > 0 ? <Button variant="accent" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Nouvelle demande</Button> : undefined} />
      {!loading && projects.length === 0 && <NoProject />}
      {projects.length > 0 && items.length === 0 && <EmptyState icon={MessageSquare} title="Aucune demande envoyée" description="Vos échanges avec l'entreprise apparaîtront ici." />}
      <div className="space-y-3">
        {items.map((s) => {
          const st = SUGGESTION_STATUS[s.status] ?? SUGGESTION_STATUS.soumise;
          return (
            <article key={s.id} className="rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2"><Badge variant="outline">{TYPE_LABELS[s.type]}</Badge><h2 className="font-heading font-semibold">{s.title}</h2></div>
                <Badge variant={st.variant}>{st.label}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{nameOf(s.project_id)} · {fmtDate(s.created_at)}</p>
              {s.content && <p className="mt-2 whitespace-pre-line text-sm">{s.content}</p>}
              {s.response_to_client && <div className="mt-3 rounded-lg bg-accent-50 p-3 text-sm"><p className="mb-0.5 text-xs font-semibold text-accent-700">Réponse de l&apos;entreprise</p>{s.response_to_client}</div>}
              {s.decision_motif && <p className="mt-2 text-sm text-muted-foreground">Motif : {s.decision_motif}</p>}
            </article>
          );
        })}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nouvelle demande</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            {error && <div className={errorCls} role="alert">{error}</div>}
            {projects.length > 1 && (
              <div className="space-y-2"><Label htmlFor="s-p">Chantier</Label>
                <select id="s-p" className={selectCls} value={form.project_id} onChange={(e) => setForm({ ...form, project_id: e.target.value })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="s-t">Type</Label>
                <select id="s-t" className={selectCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{Object.entries(TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
              <div className="space-y-2"><Label htmlFor="s-c">Sujet</Label>
                <select id="s-c" className={selectCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option value="">—</option>{["Design", "Délais", "Matériaux", "Qualité", "Sécurité", "Autre"].map((c) => <option key={c}>{c}</option>)}</select></div>
            </div>
            <div className="space-y-2"><Label htmlFor="s-ti">Titre *</Label><Input id="s-ti" value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
            <div className="space-y-2"><Label htmlFor="s-co">Détails</Label><Textarea id="s-co" rows={4} maxLength={5000} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
            <DialogFooter><Button type="submit" variant="accent" disabled={saving}>{saving ? "Envoi…" : "Envoyer"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
