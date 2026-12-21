"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ProjectStatus } from "@prisma/client";
import { updateProjectStatus } from "@/app/actions/projects";

export function ProjectStatusSelect({
  projectId,
  status,
}: {
  projectId: string;
  status: ProjectStatus;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onChange(next: ProjectStatus) {
    setLoading(true);
    await updateProjectStatus(projectId, next);
    setLoading(false);
    router.refresh();
  }

  return (
    <select
      defaultValue={status}
      disabled={loading}
      onChange={(e) => onChange(e.target.value as ProjectStatus)}
      className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 focus:border-indigo-500 focus:outline-none cursor-pointer"
    >
      <option value="PENDING">Planifié</option>
      <option value="IN_PROGRESS">En cours</option>
      <option value="COMPLETED">Terminé</option>
      <option value="ARCHIVED">Archivé</option>
    </select>
  );
}
