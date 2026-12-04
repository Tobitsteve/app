"use client";

import { TasksBoard } from "@/components/tasks/tasks-board";
import { PhotoUpload } from "@/components/shared/photo-upload";
import { useUser } from "@/contexts/UserContext";

export default function ChefTaches() {
  const { organizationId, assignedProjectIds } = useUser();
  return (
    <div className="space-y-8">
      <TasksBoard title="Mes tâches" description="Les tâches de vos chantiers affectés" />
      <PhotoUpload
        organizationId={organizationId || undefined}
        projectId={assignedProjectIds?.[0] ?? null}
        category="photo"
        label="Photos du chantier"
      />
    </div>
  );
}
