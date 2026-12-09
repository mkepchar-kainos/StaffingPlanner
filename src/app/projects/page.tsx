import { getModule } from "@/lib/module-server";
import Link from "next/link";
import { byName, getData } from "@/lib/store";
import { PageHeader, Empty, HoursMeter } from "@/components/ui";
import { hoursSummary, fmtDate } from "@/lib/domain";
import { deleteProject } from "@/app/actions";
import { ConfirmDelete } from "@/components/ConfirmDelete";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const d = getData(await getModule());
  const list = [...d.projects].sort((a, b) => a.startDate.localeCompare(b.startDate) || byName(a, b));
  const allSkills = [...d.skills].sort(byName);
  const assigned = (projectId: string) => {
    const roles = new Map<string, string>();
    for (const a of d.allocations) if (a.projectId === projectId && (roles.get(a.consultantId) !== "LEAD")) roles.set(a.consultantId, a.role);
    return d.consultants.filter((c) => roles.has(c.id)).map((c) => ({ id: c.id, name: c.name, role: roles.get(c.id) })).sort(byName);
  };
  const remaining = (id: string, role: "LEAD" | "CONSULTANT", total: number) =>
    hoursSummary(total, d.allocations.filter((a) => a.projectId === id && a.role === role).reduce((s, a) => s + a.hours, 0));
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
            <thead><tr><th className="th">Project</th><th className="th">Start date</th><th className="th">End date</th><th className="th">Status</th><th className="th w-52">Lead hours</th><th className="th w-52">Consultant hours</th><th className="th w-48">Assigned consultants</th><th className="th w-72">Required skills</th><th className="th">Actions</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="td"><Link href={`/projects/${p.id}`} className="font-medium hover:text-indigo-600">{p.name}</Link><div className="text-xs text-slate-500">{p.client}</div></td>
                  <td className="td whitespace-nowrap text-sm">{fmtDate(p.startDate)}</td>
                  <td className="td whitespace-nowrap text-sm">{fmtDate(p.endDate)}</td>
                  <td className="td">{p.status}</td>
                  <td className="td"><HoursMeter s={remaining(p.id, "LEAD", p.totalLeadHours)} /></td>
                  <td className="td"><HoursMeter s={remaining(p.id, "CONSULTANT", p.totalConsultantHours)} /></td>
                  <td className="td">
                    <div className="flex flex-wrap gap-1">
                      {assigned(p.id).length === 0 ? <span className="text-xs text-slate-400">None</span> : assigned(p.id).map((c) => (
                        <Link key={c.id} href={`/consultants/${c.id}`} className={`chip ${c.role === "LEAD" ? "font-bold" : "font-normal"}`} title={c.role === "LEAD" ? "Lead" : undefined}>{c.name}</Link>
                      ))}
                    </div>
                  </td>
                  <td className="td">
                    <div className="flex flex-wrap gap-1">
                      {allSkills.map((s) => p.skillIds.includes(s.id)
                        ? <span key={s.id} className="chip font-semibold">{s.name}</span>
                        : <span key={s.id} className="rounded-full border border-slate-200 px-2 py-0.5 text-xs text-slate-400 opacity-60 dark:border-slate-700">{s.name}</span>)}
                    </div>
                  </td>
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <Link href={`/projects/${p.id}`} className="btn-ghost">Edit</Link>
                      <ConfirmDelete action={deleteProject} id={p.id} message={`Delete "${p.name}" and all its staffing?`} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
