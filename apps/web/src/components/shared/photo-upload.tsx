"use client";

import { useRef, useState } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export type SitePhoto = {
  id: string;
  fileName: string;
  preview: string;
  filePath?: string;
};

/**
 * PhotoUpload — Permet aux ouvriers / chefs d'ajouter des photos/images du chantier.
 * - Contrôle type image + taille (10 Mo max)
 * - Prévisualisation
 * - Upload vers bucket privé Supabase Storage + entrée dans `files`
 * - Optionnel : rattachement à un chantier (project_id) et une tâche (task_id)
 */
export function PhotoUpload({
  organizationId,
  projectId,
  taskId,
  category = "photo",
  bucket = "buildtrack-files",
  maxPhotos = 8,
  onPhotosChange,
  label = "Photos du chantier",
}: {
  organizationId?: string;
  projectId?: string | null;
  taskId?: string | null;
  category?: string;
  bucket?: string;
  maxPhotos?: number;
  onPhotosChange?: (photos: SitePhoto[]) => void;
  label?: string;
}) {
  const [photos, setPhotos] = useState<SitePhoto[]>([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    setMessage(null);
    if (!organizationId || !projectId) {
      setMessage("Aucun chantier sélectionné : les photos ne peuvent pas être enregistrées.");
      return;
    }
    // Liste blanche (le SVG est refusé : il peut contenir du script)
    const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
    const valid = files.filter((f) => ALLOWED.includes(f.type) && f.size <= 10 * 1024 * 1024);
    if (valid.length < files.length) setMessage("Certains fichiers ont été ignorés (JPG, PNG ou WebP, 10 Mo maximum).");
    if (valid.length === 0) return;

    setUploading(true);
    const supabase = createClient();
    const added: SitePhoto[] = [];

    for (const file of valid.slice(0, maxPhotos - photos.length)) {
      // Prévisualisation
      const preview = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target?.result as string || "");
        reader.readAsDataURL(file);
      });

      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const entry: SitePhoto = { id, fileName: file.name, preview };

      // Upload vers le bucket privé : {organisation}/{chantier}/photos/{fichier}
      const { data: { user } } = await supabase.auth.getUser();
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const filePath = `${organizationId}/${projectId}/photos/${id}.${ext}`;
      const { error: upErr } = await supabase.storage.from(bucket).upload(filePath, file, { contentType: file.type, upsert: false });
      if (upErr) {
        setMessage("L'envoi a échoué (droits ou connexion). La photo n'est pas enregistrée.");
        continue;
      }
      const { error: dbErr } = await supabase.from("files").insert({
        organization_id: organizationId,
        project_id: projectId,
        task_id: taskId || null,
        storage_path: filePath,
        file_name: file.name.slice(0, 200),
        mime_type: file.type,
        size_bytes: file.size,
        category,
        uploaded_by: user?.id,
      });
      if (dbErr) {
        setMessage("Photo envoyée mais non référencée (droits insuffisants).");
        continue;
      }
      entry.filePath = filePath;

      added.push(entry);
    }

    const next = [...photos, ...added].slice(0, maxPhotos);
    setPhotos(next);
    onPhotosChange?.(next);
    setUploading(false);
  }

  function removePhoto(id: string) {
    const next = photos.filter((p) => p.id !== id);
    setPhotos(next);
    onPhotosChange?.(next);
  }

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm font-medium">
        <Camera className="h-4 w-4" />
        {label}
      </label>
      <div className="flex flex-wrap gap-2">
        {photos.map((p) => (
          <div key={p.id} className="relative h-20 w-20 overflow-hidden rounded-md border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.preview} alt={p.fileName} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => removePhoto(p.id)}
              className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"
              aria-label="Retirer"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        {photos.length < maxPhotos && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-20 w-20 flex-col items-center justify-center rounded-md border-2 border-dashed text-muted-foreground hover:border-primary hover:text-primary"
          >
            <ImagePlus className="h-5 w-5" />
            <span className="mt-1 text-[10px]">Ajouter</span>
          </button>
        )}
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        capture="environment"
        className="hidden"
        onChange={handleSelect}
      />
      <p className="text-xs text-muted-foreground">
        {uploading ? "Envoi…" : message ?? "JPG, PNG ou WebP, 10 Mo max. Sur mobile, prenez la photo directement."}
      </p>
    </div>
  );
}