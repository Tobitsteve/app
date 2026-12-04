"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { createClient } from "@/lib/supabase/client";

type N = { id: string; title: string | null; content: string | null; is_read: boolean; created_at: string };

export default function ClientNotifications() {
  const [items, setItems] = useState<N[]>([]);
  const load = useCallback(async () => {
    const { data } = await createClient().from("client_notifications").select("id, title, content, is_read, created_at").order("created_at", { ascending: false }).limit(50);
    setItems((data ?? []) as N[]);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement des données au montage (usage légitime)
  useEffect(() => { load(); }, [load]);

  async function readAll() {
    await createClient().from("client_notifications").update({ is_read: true }).eq("is_read", false);
    load();
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={Bell} title="Notifications" description="Les nouveautés de votre chantier"
        action={items.some((i) => !i.is_read) ? <Button variant="outline" onClick={readAll}>Tout marquer comme lu</Button> : undefined} />
      {items.length === 0 && <EmptyState icon={Bell} title="Aucune notification" description="Vous serez prévenu à chaque publication ou réponse." />}
      <div className="space-y-2">
        {items.map((n) => (
          <div key={n.id} className={`rounded-xl border p-4 ${n.is_read ? "bg-card" : "border-accent-300 bg-accent-50"}`}>
            <p className="font-medium">{n.title}</p>
            {n.content && <p className="text-sm text-muted-foreground">{n.content}</p>}
            <p className="mt-1 text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("fr-FR")}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
