import { FolderKanban, Calendar, Clock, Euro } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireInternalAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { WorkspaceLayout } from "@/components/layout/WorkspaceLayout";
import { CreateProjectDialog } from "@/components/clients/CreateProjectDialog";
import { ProjectStatusPill } from "@/components/ui/status-pills";
import { ProjectStatusSelect } from "@/components/projects/ProjectStatusSelect";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const ctx = await requireInternalAuth("projects:read");
  const canManage = hasPermission(ctx.membership.role, "projects:manage");

  const [projects, clients] = await Promise.all([
    prisma.project.findMany({
      where: { organizationId: ctx.organization.id },
      include: {
        client: { select: { name: true, company: true } },
        _count: { select: { tickets: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.client.findMany({
      where: { organizationId: ctx.organization.id },
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <WorkspaceLayout ctx={ctx}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">Projets</h1>
            <p className="text-sm text-zinc-500 mt-0.5">
              Chantiers planifiés et estimations de charge injectées dans votre capacité.
            </p>
          </div>
          {canManage && <CreateProjectDialog clients={clients} />}
        </div>

        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
            <FolderKanban className="mx-auto h-8 w-8 text-zinc-300" />
            <p className="mt-3 text-sm font-medium text-zinc-900">Aucun projet</p>
            <p className="mt-1 text-xs text-zinc-500">
              Créez un projet avec ses dates pour visualiser votre charge hebdomadaire.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project) => (
              <div
                key={project.id}
                className="rounded-xl border border-zinc-200/80 bg-white p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-500 truncate">
                      {project.client.company || project.client.name}
                    </span>
                    {canManage ? (
                      <ProjectStatusSelect projectId={project.id} status={project.status} />
                    ) : (
                      <ProjectStatusPill status={project.status} />
                    )}
                  </div>

                  <h2 className="text-base font-semibold tracking-tight text-zinc-950">
                    {project.name}
                  </h2>

                  {project.description && (
                    <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                      {project.description}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-zinc-100 flex items-center justify-between text-xs text-zinc-600 font-mono">
                  <span className="inline-flex items-center gap-1 font-semibold text-zinc-950">
                    <Euro className="h-3.5 w-3.5 text-zinc-400" />
                    {project.budget.toLocaleString("fr-FR")}
                  </span>

                  <span className="inline-flex items-center gap-1 text-zinc-600">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" />
                    {project.estimatedHours}h
                  </span>

                  {project.deadline && (
                    <span className="inline-flex items-center gap-1 text-zinc-500">
                      <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                      {new Date(project.deadline).toLocaleDateString("fr-FR", {
                        day: "2-digit",
                        month: "short",
                      })}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
