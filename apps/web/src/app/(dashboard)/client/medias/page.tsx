"use client";

import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { useClientProjects } from "@/components/client/use-client-projects";
import { NoProject, ProjectPicker } from "@/components/client/project-picker";
import { createClient } from "@/lib/supabase/client";

type Media = { id: string; file_path: string; media_type: string; caption: string | null; url?: string };

export default function ClientMedias() {
  const { projects, selected, setSelected, current, loading } = useClientProjects();
  const [media, setMedia] = useState<Media[]>([]);

  useEffect(() => {
    if (!selected) return;
    async function load() {
      const supabase = createClient();
      const { data } = await supabase.from("project_media").select("id, file_path, media_type, caption")
        .eq("project_id", selected).order("published_at", { ascending: false }).limit(60);
      const rows = (data ?? []) as Media[];
      // Liens signés valables 5 minutes : aucune URL publique devinable
      const signed = await Promise.all(rows.map(async (m) => {
        const { data: s } = await supabase.storage.from("buildtrack-files").createSignedUrl(m.file_path, 300);
        return { ...m, url: s?.signedUrl };
      }));
      setMedia(signed);
    }
    load();
  }, [selected]);

  return (
    <div className="space-y-6">
      <PageHeader icon={Camera} title="Photos & vidéos" description="Le chantier en images, publiées par l'entreprise" />
      <ProjectPicker projects={projects} value={selected} onChange={setSelected} />
      {!loading && !current && <NoProject />}
      {current && media.length === 0 && <EmptyState icon={Camera} title="Aucun média publié" description="Les photos apparaîtront ici dès leur publication." />}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {media.filter((m) => m.url).map((m) => (
          <figure key={m.id} className="overflow-hidden rounded-xl border bg-card">
            {m.media_type === "video"
              ? <video src={m.url} controls preload="metadata" className="aspect-square w-full object-cover" />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={m.url} alt={m.caption ?? "Photo du chantier"} loading="lazy" className="aspect-square w-full object-cover" />}
            {m.caption && <figcaption className="p-2 text-xs text-muted-foreground">{m.caption}</figcaption>}
          </figure>
        ))}
      </div>
    </div>
  );
}
