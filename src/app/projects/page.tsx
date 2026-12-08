import Link from "next/link";
import { prisma } from "@/lib/db";
import { toIso } from "@/lib/domain";
import { Empty, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const list = await prisma.project.findMany({ orderBy: { startDate: "asc" }, include: { skills: { include: { skill: true } } } });
  return (
    <>
      <PageHeader title="Projects">
        <Link href="/projects/new" className="btn">+ New project</Link>
      </PageHeader>
      {list.length === 0 ? (
        <Empty>No projects yet.</Empty>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full">
            <thead><tr><th className="th">Project</th><th className="th">Dates</th><th className="th">Status</th><th className="th">Required skills</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="td"><Link href={`/projects/${p.id}`} className="font-medium hover:text-indigo-600">{p.name}</Link><div className="text-xs text-slate-500">{p.client}</div></td>
                  <td className="td whitespace-nowrap">{toIso(p.startDate)} → {toIso(p.endDate)}</td>
                  <td className="td">{p.status}</td>
                  <td className="td"><div className="flex flex-wrap gap-1">{p.skills.map((s) => <span key={s.skillId} className="chip">{s.skill.name}</span>)}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
