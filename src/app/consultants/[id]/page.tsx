import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { deleteConsultant, saveConsultant } from "@/app/actions";
import { ErrorBanner, PageHeader, SkillPicker } from "@/components/ui";
import { toIso } from "@/lib/domain";

export const dynamic = "force-dynamic";

export default async function ConsultantPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const isNew = id === "new";
  const [skills, c] = await Promise.all([
    prisma.skill.findMany({ orderBy: { name: "asc" } }),
    isNew
      ? null
      : prisma.consultant.findUnique({
          where: { id },
          include: { skills: true, allocations: { include: { project: true }, orderBy: { weekStart: "asc" } } },
        }),
  ]);
  if (!isNew && !c) notFound();

  const byProject = new Map<string, { id: string; name: string; client: string; from: Date; to: Date; hours: number[] }>();
  for (const a of c?.allocations ?? []) {
    const e = byProject.get(a.projectId) ?? { id: a.projectId, name: a.project.name, client: a.project.client, from: a.weekStart, to: a.weekStart, hours: [] };
    e.to = a.weekStart;
    e.hours.push(a.hours);
    byProject.set(a.projectId, e);
  }

  return (
    <>
      <PageHeader title={isNew ? "New consultant" : c!.name} />
      <ErrorBanner error={error} />
      <div className="grid gap-5 lg:grid-cols-2">
        <form action={saveConsultant} className="card space-y-4">
          {c && <input type="hidden" name="id" value={c.id} />}
          <div><label className="label">Name</label><input name="name" defaultValue={c?.name} required className="input" /></div>
          <div><label className="label">Email</label><input name="email" type="email" defaultValue={c?.email} required className="input" /></div>
          <div>
            <label className="label">Utilization target (% of 40h week)</label>
            <input name="utilizationTarget" type="number" min={0} max={100} defaultValue={c?.utilizationTarget ?? 80} required className="input w-32" />
          </div>
          <div><label className="label">Skills</label><SkillPicker all={skills} selected={c?.skills.map((s) => s.skillId) ?? []} /></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={c?.active ?? true} /> Active</label>
          <div className="flex gap-2"><button className="btn">Save</button><Link href="/consultants" className="btn-ghost">Cancel</Link></div>
        </form>

        {c && (
          <div className="space-y-5">
            <div className="card">
              <h2 className="mb-3 font-semibold">Current &amp; forecast projects</h2>
              {byProject.size === 0 ? (
                <p className="text-sm text-slate-500">No allocations yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {[...byProject.values()].map((p) => (
                    <li key={p.id} className="flex justify-between gap-2">
                      <Link href={`/projects/${p.id}`} className="font-medium hover:text-indigo-600">{p.name} <span className="font-normal text-slate-500">· {p.client}</span></Link>
                      <span className="text-slate-500">{toIso(p.from)} → {toIso(p.to)} · avg {Math.round((p.hours.reduce((a, b) => a + b, 0) / p.hours.length) * 10) / 10}h/wk</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <form action={deleteConsultant} className="card"><input type="hidden" name="id" value={c.id} /><button className="btn-danger">Delete consultant</button></form>
          </div>
        )}
      </div>
    </>
  );
}
