"use client";

import { selectCls } from "@/lib/ui";
import type { ClientProject } from "./use-client-projects";

export function ProjectPicker({ projects, value, onChange }: { projects: ClientProject[]; value: string; onChange: (id: string) => void }) {
  if (projects.length < 2) return null;
  return (
    <select aria-label="Chantier" className={selectCls + " sm:max-w-sm"} value={value} onChange={(e) => onChange(e.target.value)}>
      {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
  );
}

export function NoProject() {
  return (
    <div className="rounded-xl border border-dashed bg-card/60 p-10 text-center text-sm text-muted-foreground">
      Aucun chantier ne vous est associé pour le moment, ou votre accès a pris fin. Contactez votre entreprise.
    </div>
  );
}
