import { getModule } from "@/lib/module-server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { byName, getData } from "@/lib/store";
import { fmtDate } from "@/lib/domain";
import { deleteConsultant, saveConsultant } from "@/app/actions";
import { ErrorBanner, PageHeader, SkillPicker } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ConsultantPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const isNew = id === "new";
  const d = getData(await getModule());
  const skills = [...d.skills].sort(byName);
  const c = isNew ? null : d.consultants.find((x) => x.id === id) ?? null;
  if (!isNew && !c) notFound();

  const byProject = new Map<string, { id: string; name: string; client: string; from: string; to: string; hours: number[] }>();
  const mine = d.allocations.filter((a) => a.consultantId === id).sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  for (const a of mine) {
    const p = d.projects.find((x) => x.id === a.projectId);
    if (!p) continue;
    const e = byProject.get(p.id) ?? { id: p.id, name: p.name, client: p.client, from: a.weekStart, to: a.weekStart, hours: [] };
    e.to = a.weekStart;
    e.hours.push(a.hours);
    byProject.set(p.id, e);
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
          <div><label className="label">Skills</label><SkillPicker all={skills} selected={c?.skillIds ?? []} /></div>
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
                      <span className="text-slate-500">{fmtDate(p.from)} → {fmtDate(p.to)} · avg {Math.round((p.hours.reduce((a, b) => a + b, 0) / p.hours.length) * 10) / 10}h/wk</span>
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
