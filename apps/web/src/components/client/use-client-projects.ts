"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type ClientProject = {
  id: string; organization_id: string; name: string; code: string | null; status: string;
  description: string | null; location: string | null; start_date: string | null;
  planned_end_date: string | null; progress: number | null; organization_name: string | null;
};

/** Chantiers du client : lus via une vue qui n'expose ni budget ni données internes. */
export function useClientProjects() {
  const [projects, setProjects] = useState<ClientProject[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    createClient().from("client_published_projects").select("*").order("name").then(({ data, error: err }) => {
      if (!alive) return;
      if (err) setError("Impossible de charger vos chantiers.");
      const rows = (data ?? []) as ClientProject[];
      setProjects(rows);
      setSelected((s) => s || rows[0]?.id || "");
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  return { projects, selected, setSelected, current: projects.find((p) => p.id === selected) ?? null, loading, error };
}
