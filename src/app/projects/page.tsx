import Link from "next/link";
import { byName, getData, skillNames } from "@/lib/store";
import { PageHeader, Empty } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const d = getData();
  const list = [...d.projects].sort((a, b) => a.startDate.localeCompare(b.startDate) || byName(a, b));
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
                  <td className="td whitespace-nowrap">{p.startDate} → {p.endDate}</td>
                  <td className="td">{p.status}</td>
                  <td className="td"><div className="flex flex-wrap gap-1">{skillNames(d, p.skillIds).map((s) => <span key={s} className="chip">{s}</span>)}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
