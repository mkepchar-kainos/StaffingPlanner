import { notFound } from "next/navigation";
import Link from "next/link";
import { byName, getData } from "@/lib/store";
import { clearAllocations, deleteProject, saveAllocation, saveProject, setAllocationRole } from "@/app/actions";
import { ErrorBanner, HoursMeter, PageHeader, SkillPicker } from "@/components/ui";
import { hoursSummary, fmtDate } from "@/lib/domain";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const isNew = id === "new";
  const d = getData();
  const skills = [...d.skills].sort(byName);
  const consultants = d.consultants.filter((c) => c.active).sort(byName);
  const p = isNew ? null : d.projects.find((x) => x.id === id) ?? null;
  if (!isNew && !p) notFound();

  const byPerson = new Map<string, { id: string; name: string; role: string; weeks: { w: string; h: number }[] }>();
  const staffed = { LEAD: 0, CONSULTANT: 0 };
  for (const a of d.allocations.filter((x) => x.projectId === id).sort((x, y) => x.weekStart.localeCompare(y.weekStart))) {
    staffed[a.role] += a.hours;
    const c = d.consultants.find((x) => x.id === a.consultantId);
    if (!c) continue;
    const e = byPerson.get(c.id) ?? { id: c.id, name: c.name, role: a.role, weeks: [] };
    e.weeks.push({ w: a.weekStart, h: a.hours });
    byPerson.set(c.id, e);
  }
  const lead = hoursSummary(p?.totalLeadHours ?? 0, staffed.LEAD);
  const cons = hoursSummary(p?.totalConsultantHours ?? 0, staffed.CONSULTANT);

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
            <div><label className="label">Start</label><input type="date" name="startDate" defaultValue={p?.startDate ?? ""} required className="input" /></div>
            <div><label className="label">End</label><input type="date" name="endDate" defaultValue={p?.endDate ?? ""} required className="input" /></div>
            <div><label className="label">Total Lead Hours</label><input type="number" name="totalLeadHours" min={0} step={0.5} defaultValue={p?.totalLeadHours ?? 0} required className="input" /></div>
            <div><label className="label">Total Consultant Hours</label><input type="number" name="totalConsultantHours" min={0} step={0.5} defaultValue={p?.totalConsultantHours ?? 0} required className="input" /></div>
            <div>
              <label className="label">Status</label>
              <select name="status" defaultValue={p?.status ?? "PIPELINE"} className="input"><option>PIPELINE</option><option>CONFIRMED</option><option>ACTIVE</option></select>
            </div>
          </div>
          <div><label className="label">Required skills</label><SkillPicker all={skills} selected={p?.skillIds ?? []} /></div>
          <div><label className="label">Notes</label><textarea name="notes" defaultValue={p?.notes ?? ""} rows={3} className="input" /></div>
          <div className="flex gap-2"><button className="btn">Save</button><Link href="/projects" className="btn-ghost">Cancel</Link></div>
        </form>

        {p && (
          <div className="space-y-5">
            <div className="card space-y-4">
              <h2 className="font-semibold">Hours to staff</h2>
              <HoursMeter label="Lead hours" s={lead} />
              <HoursMeter label="Consultant hours" s={cons} />
            </div>
            <form action={saveAllocation} className="card space-y-3">
              <h2 className="font-semibold">Add / update staffing</h2>
              <input type="hidden" name="projectId" value={p.id} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Consultant</label>
                  <select name="consultantId" required className="input">{consultants.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                </div>
                <div>
                  <label className="label">Role on project</label>
                  <select name="role" defaultValue="CONSULTANT" className="input"><option value="LEAD">Lead</option><option value="CONSULTANT">Consultant</option></select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className="label">From</label><input type="date" name="from" defaultValue={p.startDate} required className="input" /></div>
                <div><label className="label">To</label><input type="date" name="to" defaultValue={p.endDate} required className="input" /></div>
                <div><label className="label">Hours / week</label><input type="number" name="hours" min={0} max={80} step={0.5} defaultValue={20} required className="input" /></div>
              </div>
              <p className="text-xs text-slate-500">Applies to each week in the range. Use 0 hours to remove those weeks. To change only a role, use &quot;Save role&quot; in the Staffed consultants list. Lead and consultant hours are tracked separately above.</p>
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
                        <span className={`ml-2 ${e.role === "LEAD" ? "chip" : "chip-miss"}`}>{e.role === "LEAD" ? "Lead" : "Consultant"}</span>
                        <div className="text-slate-500">{fmtDate(e.weeks[0].w)} → {fmtDate(e.weeks[e.weeks.length - 1].w)} · {e.weeks.length} wks · avg {Math.round((e.weeks.reduce((s, x) => s + x.h, 0) / e.weeks.length) * 10) / 10}h/wk · {Math.round(e.weeks.reduce((s, x) => s + x.h, 0) * 10) / 10}h total</div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <form action={setAllocationRole} className="flex items-center gap-1">
                          <input type="hidden" name="projectId" value={p.id} />
                          <input type="hidden" name="consultantId" value={e.id} />
                          <select name="role" defaultValue={e.role} className="input w-32 py-1"><option value="LEAD">Lead</option><option value="CONSULTANT">Consultant</option></select>
                          <button className="btn-ghost py-1">Save role</button>
                        </form>
                        <form action={clearAllocations}><input type="hidden" name="projectId" value={p.id} /><input type="hidden" name="consultantId" value={e.id} /><button className="btn-danger">Remove</button></form>
                      </div>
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
