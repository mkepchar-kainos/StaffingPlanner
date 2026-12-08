import Link from "next/link";
import { prisma } from "@/lib/db";
import { capacityHours } from "@/lib/domain";
import { Empty, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ConsultantsPage() {
  const list = await prisma.consultant.findMany({ orderBy: { name: "asc" }, include: { skills: { include: { skill: true } } } });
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
            <thead><tr><th className="th">Name</th><th className="th">Target</th><th className="th">Skills</th><th className="th">Status</th></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="td"><Link href={`/consultants/${c.id}`} className="font-medium hover:text-indigo-600">{c.name}</Link><div className="text-xs text-slate-500">{c.email}</div></td>
                  <td className="td">{c.utilizationTarget}% ({capacityHours(c.utilizationTarget)}h)</td>
                  <td className="td"><div className="flex flex-wrap gap-1">{c.skills.map((s) => <span key={s.skillId} className="chip">{s.skill.name}</span>)}</div></td>
                  <td className="td">{c.active ? "Active" : "Inactive"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
