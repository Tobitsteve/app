"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/contexts/UserContext";
import { selectCls, errorCls, fmtDate } from "@/lib/ui";

const STATUS: Record<string, { label: string; variant: "secondary" | "info" | "warning" | "success" | "destructive" | "outline" }> = {
  soumise: { label: "Nouvelle", variant: "warning" }, en_examen: { label: "En examen", variant: "info" },
  reponse_chef: { label: "Répondue", variant: "info" }, transmise_patron: { label: "À décider", variant: "warning" },
  acceptee: { label: "Acceptée", variant: "success" }, refusee: { label: "Refusée", variant: "destructive" },
  etude_complementaire: { label: "Étude", variant: "warning" }, cloturee: { label: "Clôturée", variant: "outline" },
};

type S = { id: string; type: string; title: string; content: string | null; status: string; created_at: string; response_to_client: string | null; response_by_chef: string | null; decision_motif: string | null; projects: { name: string } | null };

/** Boîte des retours clients. mode="chef" : répondre / transmettre. mode="patron" : décider. */
export function SuggestionsInbox({ mode }: { mode: "chef" | "patron" }) {
  const { organizationId } = useUser();
  const [items, setItems] = useState<S[]>([]);
  const [sel, setSel] = useState<S | null>(null);
  const [f, setF] = useState({ internal: "", toClient: "", forward: false, decision: "acceptee", motif: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!organizationId) return;
    const { data } = await createClient().from("client_suggestions")
      .select("id, type, title, content, status, created_at, response_to_client, response_by_chef, decision_motif, projects(name)")
      .eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(100);
    setItems((data ?? []) as unknown as S[]);
  }, [organizationId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!sel) return;
    setSaving(true); setError(null);
    const supabase = createClient();
    const { error: err } = mode === "chef"
      ? await supabase.rpc("chef_respond_suggestion", { p_id: sel.id, p_internal_note: f.internal || null, p_to_client: f.toClient || null, p_forward: f.forward })
      : await supabase.rpc("patron_decide_suggestion", { p_id: sel.id, p_decision: f.decision, p_motif: f.motif || null, p_to_client: f.toClient || null });
    setSaving(false);
    if (err) return setError(err.message.includes("motif_required") ? "Un refus doit être justifié (5 caractères minimum)." : err.message.includes("already_decided") ? "Cette demande est déjà tranchée." : "Action impossible.");
    setSel(null);
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={MessageSquare} title="Retours clients" description={mode === "chef" ? "Répondez aux clients ou transmettez au patron. Vous ne décidez pas des changements majeurs." : "Décidez des suggestions. Rien ne modifie le chantier automatiquement."} />
      {items.length === 0 && <EmptyState icon={MessageSquare} title="Aucun retour client" description="Les suggestions et questions de vos clients apparaîtront ici." />}
      <div className="space-y-3">
        {items.map((s) => {
          const st = STATUS[s.status] ?? STATUS.soumise;
          const closed = ["acceptee", "refusee", "cloturee"].includes(s.status);
          return (
            <article key={s.id} className="rounded-xl border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2"><Badge variant="outline">{s.type}</Badge><h2 className="font-heading font-semibold">{s.title}</h2></div>
                <Badge variant={st.variant}>{st.label}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{s.projects?.name} · {fmtDate(s.created_at)}</p>
              {s.content && <p className="mt-2 whitespace-pre-line text-sm">{s.content}</p>}
              {s.response_by_chef && <p className="mt-2 rounded-md bg-muted p-2 text-xs"><strong>Note du chef :</strong> {s.response_by_chef}</p>}
              {s.response_to_client && <p className="mt-2 rounded-md bg-accent-50 p-2 text-xs"><strong>Réponse au client :</strong> {s.response_to_client}</p>}
              {(mode === "patron" || !closed) && (
                <Button size="sm" variant="outline" className="mt-3" onClick={() => { setSel(s); setError(null); setF({ internal: "", toClient: "", forward: false, decision: "acceptee", motif: "" }); }}>
                  {mode === "chef" ? "Répondre / transmettre" : "Décider"}
                </Button>
              )}
            </article>
          );
        })}
      </div>

      <Dialog open={!!sel} onOpenChange={(o) => !o && setSel(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{mode === "chef" ? "Répondre au client" : "Décision de la direction"}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <p className="text-sm font-medium">{sel?.title}</p>
            {error && <div className={errorCls} role="alert">{error}</div>}
            {mode === "chef" ? (
              <>
                <div className="space-y-2"><Label htmlFor="i-n">Note interne (jamais visible par le client)</Label><Textarea id="i-n" rows={2} maxLength={2000} value={f.internal} onChange={(e) => setF({ ...f, internal: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor="i-c">Réponse au client</Label><Textarea id="i-c" rows={3} maxLength={2000} value={f.toClient} onChange={(e) => setF({ ...f, toClient: e.target.value })} /></div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.forward} onChange={(e) => setF({ ...f, forward: e.target.checked })} />Transmettre au patron pour décision</label>
              </>
            ) : (
              <>
                <div className="space-y-2"><Label htmlFor="d-d">Décision</Label>
                  <select id="d-d" className={selectCls} value={f.decision} onChange={(e) => setF({ ...f, decision: e.target.value })}>
                    <option value="acceptee">Accepter</option><option value="refusee">Refuser (motif obligatoire)</option><option value="etude_complementaire">Demander une étude</option><option value="cloturee">Clôturer</option></select></div>
                <div className="space-y-2"><Label htmlFor="d-m">Motif</Label><Input id="d-m" maxLength={500} value={f.motif} onChange={(e) => setF({ ...f, motif: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor="d-c">Message au client</Label><Textarea id="d-c" rows={3} maxLength={2000} value={f.toClient} onChange={(e) => setF({ ...f, toClient: e.target.value })} /></div>
              </>
            )}
            <DialogFooter><Button type="submit" variant="accent" disabled={saving}>{saving ? "Envoi…" : "Valider"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
