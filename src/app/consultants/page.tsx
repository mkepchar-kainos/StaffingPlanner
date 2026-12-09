import { getModule } from "@/lib/module-server";
import Link from "next/link";
import { byName, getData } from "@/lib/store";
import { capacityHours } from "@/lib/domain";
import { Empty, PageHeader } from "@/components/ui";
import { deleteConsultant } from "@/app/actions";
import { ConfirmDelete } from "@/components/ConfirmDelete";

export const dynamic = "force-dynamic";

export default async function ConsultantsPage() {
  const d = getData(await getModule());
  const list = [...d.consultants].sort(byName);
  const allSkills = [...d.skills].sort(byName);
  return (
    <>
      <PageHeader title="Consultants">
        <Link href="/consultants/new" className="btn">+ New consultant</Link>
      </PageHeader>
      {list.length === 0 ? (
        <Empty>No consultants yet.</Empty>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full">
            <thead><tr><th className="th">Name</th><th className="th">Target</th><th className="th w-96">Skills</th><th className="th">Status</th><th className="th">Actions</th></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="td"><Link href={`/consultants/${c.id}`} className="font-medium hover:text-indigo-600">{c.name}</Link><div className="text-xs text-slate-500">{c.email}</div></td>
                  <td className="td">{c.utilizationTarget}% ({capacityHours(c.utilizationTarget)}h)</td>
                  <td className="td">
                    <div className="flex flex-wrap gap-1">
                      {allSkills.map((s) => c.skillIds.includes(s.id)
                        ? <span key={s.id} className="chip font-semibold">{s.name}</span>
                        : <span key={s.id} className="rounded-full border border-slate-200 px-2 py-0.5 text-xs text-slate-400 opacity-60 dark:border-slate-700">{s.name}</span>)}
                    </div>
                  </td>
                  <td className="td">{c.active ? "Active" : "Inactive"}</td>
                  <td className="td">
                    <div className="flex items-center gap-2">
                      <Link href={`/consultants/${c.id}`} className="btn-ghost">Edit</Link>
                      <ConfirmDelete action={deleteConsultant} id={c.id} message={`Delete "${c.name}" and all their allocations?`} />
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
