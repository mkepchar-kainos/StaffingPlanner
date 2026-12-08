import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { clearAllocations, deleteProject, saveAllocation, saveProject } from "@/app/actions";
import { ErrorBanner, PageHeader, SkillPicker } from "@/components/ui";
import { toIso } from "@/lib/domain";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const isNew = id === "new";
  const [skills, consultants, p] = await Promise.all([
    prisma.skill.findMany({ orderBy: { name: "asc" } }),
    prisma.consultant.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    isNew ? null : prisma.project.findUnique({ where: { id }, include: { skills: true, allocations: { include: { consultant: true }, orderBy: { weekStart: "asc" } } } }),
  ]);
  if (!isNew && !p) notFound();

  const byPerson = new Map<string, { id: string; name: string; weeks: { w: string; h: number }[] }>();
  for (const a of p?.allocations ?? []) {
    const e = byPerson.get(a.consultantId) ?? { id: a.consultantId, name: a.consultant.name, weeks: [] };
    e.weeks.push({ w: toIso(a.weekStart), h: a.hours });
    byPerson.set(a.consultantId, e);
  }

  return (
    <>
      <PageHeader title={isNew ? "New project" : p!.name}>
        {p && <Link href={`/match?project=${p.id}`} className="btn">Find consultants</Link>}
      </PageHeader>
      <ErrorBanner error={error} />
      <div className="grid gap-5 lg:grid-cols-2">
        <form action={saveProject} className="card space-y-4">
          {p && <input type="hidden" name="id" value={p.id} />}
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Name</label><input name="name" defaultValue={p?.name} required className="input" /></div>
            <div><label className="label">Client</label><input name="client" defaultValue={p?.client} required className="input" /></div>
            <div><label className="label">Start</label><input type="date" name="startDate" defaultValue={p ? toIso(p.startDate) : ""} required className="input" /></div>
            <div><label className="label">End</label><input type="date" name="endDate" defaultValue={p ? toIso(p.endDate) : ""} required className="input" /></div>
            <div>
              <label className="label">Status</label>
              <select name="status" defaultValue={p?.status ?? "PIPELINE"} className="input"><option>PIPELINE</option><option>CONFIRMED</option><option>ACTIVE</option></select>
            </div>
          </div>
          <div><label className="label">Required skills</label><SkillPicker all={skills} selected={p?.skills.map((s) => s.skillId) ?? []} /></div>
          <div><label className="label">Notes</label><textarea name="notes" defaultValue={p?.notes ?? ""} rows={3} className="input" /></div>
          <div className="flex gap-2"><button className="btn">Save</button><Link href="/projects" className="btn-ghost">Cancel</Link></div>
        </form>

        {p && (
          <div className="space-y-5">
            <form action={saveAllocation} className="card space-y-3">
              <h2 className="font-semibold">Set weekly hours forecast</h2>
              <input type="hidden" name="projectId" value={p.id} />
              <div>
                <label className="label">Consultant</label>
                <select name="consultantId" required className="input">{consultants.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className="label">From</label><input type="date" name="from" defaultValue={toIso(p.startDate)} required className="input" /></div>
                <div><label className="label">To</label><input type="date" name="to" defaultValue={toIso(p.endDate)} required className="input" /></div>
                <div><label className="label">Hours / week</label><input type="number" name="hours" min={0} max={80} step={0.5} defaultValue={20} required className="input" /></div>
              </div>
              <p className="text-xs text-slate-500">Applies to each week in the range. Use 0 hours to remove those weeks.</p>
              <button className="btn">Apply</button>
            </form>

            <div className="card">
              <h2 className="mb-3 font-semibold">Staffed consultants</h2>
              {byPerson.size === 0 ? <p className="text-sm text-slate-500">Nobody staffed yet.</p> : (
                <ul className="space-y-3 text-sm">
                  {[...byPerson.values()].map((e) => (
                    <li key={e.id} className="flex items-start justify-between gap-2">
                      <div>
                        <Link href={`/consultants/${e.id}`} className="font-medium hover:text-indigo-600">{e.name}</Link>
                        <div className="text-slate-500">{e.weeks[0].w} → {e.weeks[e.weeks.length - 1].w} · {e.weeks.length} wks · avg {Math.round((e.weeks.reduce((s, x) => s + x.h, 0) / e.weeks.length) * 10) / 10}h/wk</div>
                      </div>
                      <form action={clearAllocations}><input type="hidden" name="projectId" value={p.id} /><input type="hidden" name="consultantId" value={e.id} /><button className="btn-danger">Remove</button></form>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <form action={deleteProject} className="card"><input type="hidden" name="id" value={p.id} /><button className="btn-danger">Delete project</button></form>
          </div>
        )}
      </div>
    </>
  );
}
