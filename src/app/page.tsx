import { Fragment } from "react";
import Link from "next/link";
import { addWeeks, fmtDate, mondayOf, parseIso, toIso, weeksBetween, matchConsultants, hoursSummary, WEEK_HOURS, type WeekCell } from "@/lib/domain";
import { loadAvailability, loadMatchInputs } from "@/lib/queries";
import { byName, getData, skillNames } from "@/lib/store";
import { saveAllocation } from "@/app/actions";
import { Empty, ErrorBanner, HoursMeter, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

const COLORS = {
  over: "bg-red-500/90 text-white",
  on: "bg-sky-500/80 text-white",
  free: "bg-yellow-300 text-yellow-950",
  lots: "bg-emerald-500 text-white",
} as const;

function cellColor(c: WeekCell) {
  if (c.status === "over") return COLORS.over;
  if (c.status === "on") return COLORS.on;
  return c.available >= 10 ? COLORS.lots : COLORS.free;
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();
const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const one = (k: string) => { const v = raw[k]; return Array.isArray(v) ? v[0] : v; };
  const sp = { start: one("start"), weeks: one("weeks"), skill: one("skill") };
  const data = getData();

  // Find-consultants state
  const projects = [...data.projects].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const project = projects.find((p) => p.id === one("project"));
  const allSkills = [...data.skills].sort(byName);
  const reqParam = raw.req === undefined ? undefined : ([] as string[]).concat(raw.req);
  const reqSkills = reqParam ?? (project ? skillNames(data, project.skillIds) : []);
  const fromS = isDate(one("from")) ? one("from")! : project ? project.startDate : toIso(mondayOf(new Date()));
  const toS = isDate(one("to")) ? one("to")! : project ? project.endDate : toIso(addWeeks(mondayOf(new Date()), 11));
  const need = Math.max(0, Number(one("need")) || 20);
  const finding = one("find") !== undefined || !!project;

  let results: ReturnType<typeof matchConsultants> = [];
  let matchWeeks: string[] = [];
  if (finding && toS >= fromS) {
    matchWeeks = weeksBetween(parseIso(fromS), parseIso(toS)).slice(0, 52).map(toIso);
    results = matchConsultants(loadMatchInputs(matchWeeks), reqSkills, matchWeeks, need);
  }

  const start = isDate(sp.start) ? mondayOf(parseIso(sp.start!)) : project ? mondayOf(parseIso(fromS)) : mondayOf(new Date());
  const count = Math.min(26, Math.max(4, Number(sp.weeks) || 12));
  const weeks = Array.from({ length: count }, (_, i) => addWeeks(start, i));
  const skillFilter = sp.skill ?? "";
  const rows = loadAvailability(weeks.map(toIso));
  const skills = allSkills;
  const shown = skillFilter ? rows.filter((r) => r.skills.includes(skillFilter)) : rows;

  const matchState: Record<string, string> = {};
  if (project) matchState.project = project.id;
  if (finding) { matchState.find = "1"; matchState.from = fromS; matchState.to = toS; matchState.need = String(need); }
  const viewState = (s: Date) => ({ start: toIso(s), weeks: String(count), ...(skillFilter ? { skill: skillFilter } : {}) });
  const reqEntries: [string, string][] = reqSkills.map((s) => ["req", s]);
  const href = (view: Record<string, string>) => {
    const u = new URLSearchParams({ ...matchState, ...view });
    reqEntries.forEach(([k, v]) => u.append(k, v));
    return `?${u.toString()}`;
  };
  const qs = (s: Date) => href(viewState(s));
  const returnTo = "/" + href(viewState(start));
  const hidden = (obj: Record<string, string>, extra: [string, string][] = []) => (
    <>
      {Object.entries(obj).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {extra.map(([k, v], i) => <input key={k + i} type="hidden" name={k} value={v} />)}
    </>
  );
  const sum = (role: "LEAD" | "CONSULTANT", total: number) =>
    project ? hoursSummary(total, data.allocations.filter((a) => a.projectId === project.id && a.role === role).reduce((s, a) => s + a.hours, 0)) : null;

  return (
    <>
      <PageHeader title="Availability">
        <Link href={qs(addWeeks(start, -4))} className="btn-ghost">← 4 wks</Link>
        <Link href={qs(mondayOf(new Date()))} className="btn-ghost">Today</Link>
        <Link href={qs(addWeeks(start, 4))} className="btn-ghost">4 wks →</Link>
      </PageHeader>
      <ErrorBanner error={one("error")} />

      <section className="card mb-4 space-y-4">
        <h2 className="text-lg font-semibold">Find &amp; assign consultants</h2>
        <form className="space-y-4">
          {hidden(viewState(start))}
          <input type="hidden" name="find" value="1" />
          <div className="grid gap-3 md:grid-cols-4">
            <div className="md:col-span-1">
              <label className="label">Project (loads skills &amp; dates)</label>
              <select name="project" defaultValue={project?.id ?? ""} className="input">
                <option value="">— none —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.client})</option>)}
              </select>
            </div>
            <div><label className="label">From</label><input type="date" name="from" defaultValue={fromS} className="input" /></div>
            <div><label className="label">To</label><input type="date" name="to" defaultValue={toS} className="input" /></div>
            <div><label className="label">Hours / week needed</label><input type="number" name="need" min={0} max={80} step={0.5} defaultValue={need} className="input" /></div>
          </div>
          <div>
            <label className="label">Required skills</label>
            <div className="flex flex-wrap gap-2">
              {allSkills.map((s) => (
                <label key={s.id} className="cursor-pointer">
                  <input type="checkbox" name="req" value={s.name} defaultChecked={reqSkills.includes(s.name)} className="peer sr-only" />
                  <span className="inline-block rounded-full border border-slate-300 px-3 py-1 text-sm peer-checked:border-indigo-600 peer-checked:bg-indigo-600 peer-checked:text-white dark:border-slate-600">{s.name}</span>
                </label>
              ))}
            </div>
          </div>
          <p className="text-xs text-slate-500">Changing the project reloads its skills and dates; edit them afterwards and search again.</p>
          <button className="btn">Search</button>
        </form>

        {project && (
          <div className="grid gap-5 md:grid-cols-2">
            <HoursMeter label={`${project.name} – lead hours`} s={sum("LEAD", project.totalLeadHours)!} />
            <HoursMeter label={`${project.name} – consultant hours`} s={sum("CONSULTANT", project.totalConsultantHours)!} />
          </div>
        )}

        {!finding ? (
          <Empty>Pick a project or choose skills, dates and hours, then search.</Empty>
        ) : toS < fromS ? (
          <Empty>End date must be on/after start date.</Empty>
        ) : results.length === 0 ? (
          <Empty>No active consultants found.</Empty>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">{matchWeeks.length} weeks · need {need}h/wk · skills: {reqSkills.length ? reqSkills.join(", ") : "any"}{!project && " · select a project to assign"}</p>
            {results.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700 flex flex-wrap items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-lg font-bold text-white">{r.score}</div>
                <div className="min-w-48 flex-1">
                  <Link href={`/consultants/${r.id}`} className="font-semibold hover:text-indigo-600">{r.name}</Link>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {r.matchedSkills.map((s) => <span key={s} className="chip">✓ {s}</span>)}
                    {r.missingSkills.map((s) => <span key={s} className="chip-miss">missing {s}</span>)}
                  </div>
                </div>
                <div className="text-sm">
                  <div>Avg free: <b>{fmt(r.avgAvailable)}h</b>/wk</div>
                  <div className="text-slate-500">Min free: {fmt(r.minAvailable)}h</div>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${r.fitsHours ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"}`}>
                  {r.fitsHours ? "Fits every week" : "Over target in some weeks"}
                </span>
                {project && (
                  <form action={saveAllocation} className="flex items-end gap-2">
                    <input type="hidden" name="consultantId" value={r.id} />
                    <input type="hidden" name="projectId" value={project.id} />
                    <input type="hidden" name="from" value={fromS} />
                    <input type="hidden" name="to" value={toS} />
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <div>
                      <label className="label">Role</label>
                      <select name="role" defaultValue="CONSULTANT" className="input">
                        <option value="CONSULTANT">Consultant</option>
                        <option value="LEAD">Lead</option>
                      </select>
                    </div>
                    <div>
                      <label className="label">Hrs/wk</label>
                      <input type="number" name="hours" min={0} max={80} step={0.5} defaultValue={need} className="input w-20" />
                    </div>
                    <button className="btn">Assign</button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <form className="card mb-4 flex flex-wrap items-end gap-3">
        {hidden(matchState, reqEntries)}
        <div>
          <label className="label">Start week</label>
          <input type="date" name="start" defaultValue={toIso(start)} className="input" />
        </div>
        <div>
          <label className="label">Weeks</label>
          <input type="number" name="weeks" min={4} max={26} defaultValue={count} className="input w-24" />
        </div>
        <div>
          <label className="label">Skill</label>
          <select name="skill" defaultValue={skillFilter} className="input">
            <option value="">All skills</option>
            {skills.map((s) => <option key={s.id}>{s.name}</option>)}
          </select>
        </div>
        <button className="btn">Apply</button>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded px-2 py-1 ${COLORS.lots}`}>10h+ free</span>
          <span className={`rounded px-2 py-1 ${COLORS.free}`}>Some free</span>
          <span className={`rounded px-2 py-1 ${COLORS.on}`}>At target</span>
          <span className={`rounded px-2 py-1 ${COLORS.over}`}>Over target</span>
        </div>
      </form>

      {shown.length === 0 ? (
        <Empty>No consultants match. <Link href="/consultants/new" className="text-indigo-600 underline">Add a consultant</Link> or clear the skill filter.</Empty>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className="th sticky left-0 bg-white dark:bg-slate-900">Consultant</th>
                {weeks.map((w) => (
                  <th key={toIso(w)} className="th px-1 text-center leading-tight" title={fmtDate(toIso(w))}>
                    {fmtDate(toIso(w)).slice(0, 5)}
                    <div className="font-normal normal-case">{w.getUTCFullYear()}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <Fragment key={r.id}>
                <tr className="border-t border-slate-200 dark:border-slate-700">
                  <td className="td sticky left-0 min-w-52 bg-white dark:bg-slate-900">
                    <Link href={`/consultants/${r.id}`} className="font-medium hover:text-indigo-600">{r.name}</Link>
                    <div className="text-xs text-slate-500">Target {r.target}% · {fmt((WEEK_HOURS * r.target) / 100)}h/wk</div>
                  </td>
                  {r.cells.map((c) => {
                    const d = r.detail[c.week] ?? [];
                    const tip = `${fmtDate(c.week)}: ${fmt(c.allocated)}h of ${fmt(c.capacity)}h target (${c.utilizationPct}% of 40h)\n` + d.map((x) => `${x.project}: ${x.hours}h`).join("\n");
                    return (
                      <td key={c.week} className="p-0.5" title={tip}>
                        <div className={`rounded-md px-1 py-2 text-center text-xs font-semibold ${cellColor(c)}`}>
                          {c.available > 0 ? `+${fmt(c.available)}` : fmt(c.available)}
                        </div>
                      </td>
                    );
                  })}
                </tr>
                {r.projects.length === 0 && (
                  <tr><td colSpan={weeks.length + 1} className="td pt-0 pl-6 text-xs text-slate-400">No projects in this range</td></tr>
                )}
                {r.projects.map((p) => (
                  <tr key={p.id} className="text-xs">
                    <td className="sticky left-0 bg-white py-1 pr-3 pl-6 dark:bg-slate-900">
                      <Link href={`/projects/${p.id}`} className="hover:text-indigo-600">↳ {p.name}</Link>
                      <span className="text-slate-500"> · {p.client}</span>
                    </td>
                    {weeks.map((w) => {
                      const h = p.weekly[toIso(w)];
                      return (
                        <td key={toIso(w)} className="p-0.5 text-center">
                          {h ? <span className="inline-block w-full rounded bg-indigo-100 py-1 font-medium text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">{fmt(h)}h</span> : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500">Cells show hours available vs. each consultant&apos;s utilization target (negative = over target). Indented rows show each assigned project and its hours per week.</p>
    </>
  );
}
