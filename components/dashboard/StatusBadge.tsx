import { ProjectStatusPill } from "@/components/ui/status-pills";

export type ProjectStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "ARCHIVED";

export function StatusBadge({ status }: { status: ProjectStatus | string }) {
  return <ProjectStatusPill status={status} />;
}
