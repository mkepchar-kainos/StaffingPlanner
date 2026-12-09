import { getModule } from "@/lib/module-server";
import Link from "next/link";
import { addWeeks, mondayOf, parseIso, toIso, weeksBetween, matchConsultants, hoursSummary, suggestWeeklyHours } from "@/lib/domain";
import { loadMatchInputs } from "@/lib/queries";
import { byName, getData, skillNames } from "@/lib/store";
import { saveAllocation, clearAllocations } from "@/app/actions";
import { ProjectPicker } from "@/components/ProjectPicker";
import { AssignForm } from "@/components/AssignForm";
import { Empty, ErrorBanner, HoursMeter, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();
const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export default async function MatchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const one = (k: string) => { const v = raw[k]; return Array.isArray(v) ? v[0] : v; };
  const m = await getModule();
  const data = getData(m);

  const projects = [...data.projects].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const project = projects.find((p) => p.id === one("project"));
  const allSkills = [...data.skills].sort(byName);
  const reqParam = raw.req === undefined ? undefined : ([] as string[]).concat(raw.req);
  const reqSkills = reqParam ?? (project ? skillNames(data, project.skillIds) : []);
  const fromS = isDate(one("from")) ? one("from")! : project ? project.startDate : toIso(mondayOf(new Date()));
  const toS = isDate(one("to")) ? one("to")! : project ? project.endDate : toIso(addWeeks(mondayOf(new Date()), 11));
  const finding = one("find") !== undefined || !!project;

  const staffedBy = (role: "LEAD" | "CONSULTANT") =>
    project ? data.allocations.filter((a) => a.projectId === project.id && a.role === role).reduce((s, a) => s + a.hours, 0) : 0;
  const leadSum = project ? hoursSummary(project.totalLeadHours, staffedBy("LEAD")) : null;
  const consSum = project ? hoursSummary(project.totalConsultantHours, staffedBy("CONSULTANT")) : null;

  let results: ReturnType<typeof matchConsultants> = [];
  let matchWeeks: string[] = [];
  if (finding && toS >= fromS) matchWeeks = weeksBetween(parseIso(fromS), parseIso(toS)).slice(0, 156).map(toIso);
  const leadNeed = leadSum ? suggestWeeklyHours(leadSum.remaining, matchWeeks.length) : 0;
  const consNeed = consSum ? suggestWeeklyHours(consSum.remaining, matchWeeks.length) : 0;
  if (matchWeeks.length) results = matchConsultants(loadMatchInputs(m, matchWeeks), reqSkills, matchWeeks, consNeed);

  const u = new URLSearchParams();
  if (project) u.set("project", project.id);
  if (finding) { u.set("find", "1"); u.set("from", fromS); u.set("to", toS); }
  reqSkills.forEach((s) => u.append("req", s));
  const returnTo = `/match?${u.toString()}`;

  return (
    <>
      <PageHeader title="Find & assign consultants" />
      <ErrorBanner error={one("error")} />

      <section className="card space-y-4">
        <form className="space-y-4">
          <input type="hidden" name="find" value="1" />
          <div className="grid gap-3 md:grid-cols-3">
            <div className="md:col-span-1">
              <label className="label">Project (loads skills &amp; dates)</label>
              <ProjectPicker options={projects.map((p) => ({ id: p.id, label: `${p.name} (${p.client})`, start: p.startDate, end: p.endDate }))} defaultId={project?.id} />
            </div>
            <div><label className="label">From</label><input type="date" name="from" defaultValue={fromS} className="input" /></div>
            <div><label className="label">To</label><input type="date" name="to" defaultValue={toS} className="input" /></div>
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
          <>
            <div className="grid gap-5 md:grid-cols-2">
              <HoursMeter label={`${project.name} – lead hours`} s={leadSum!} />
              <HoursMeter label={`${project.name} – consultant hours`} s={consSum!} />
            </div>
            <p className="text-sm text-slate-600">
              Suggested pace over {matchWeeks.length} {matchWeeks.length === 1 ? "week" : "weeks"} (remaining hours ÷ weeks):{" "}
              <b>Lead {fmt(leadNeed)}h/wk</b> · <b>Consultant {fmt(consNeed)}h/wk</b>
            </p>
          </>
        )}

        {!finding ? (
          <Empty>Pick a project or choose skills and dates, then search.</Empty>
        ) : toS < fromS ? (
          <Empty>End date must be on/after start date.</Empty>
        ) : results.length === 0 ? (
          <Empty>No active consultants found.</Empty>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">{matchWeeks.length} weeks · skills: {reqSkills.length ? reqSkills.join(", ") : "any"}{!project && " · select a project to assign and get hour suggestions"}</p>
            {results.map((r) => (
              <div key={r.id} className={`grid items-center gap-4 rounded-lg border border-slate-200 p-3 dark:border-slate-700 ${project ? "grid-cols-[3rem_minmax(10rem,1fr)_9rem_17rem_27rem]" : "grid-cols-[3rem_minmax(10rem,1fr)_9rem]"}`}>
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-lg font-bold text-white">{r.score}</div>
                <div className="min-w-0">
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
                {project ? (
                  <div className="flex flex-col gap-1 text-xs font-semibold">
                    {([["Lead", leadNeed], ["Consultant", consNeed]] as const).map(([label, h]) => {
                      const ok = r.minAvailable >= h;
                      return (
                        <span key={label} className={`rounded-full px-3 py-1 ${ok ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"}`}>
                          {label} {fmt(h)}h/wk: {ok ? "fits" : "over target some weeks"}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
                {project && (
                  <div className="flex items-end gap-2">
                    <AssignForm
                      action={saveAllocation}
                      consultantId={r.id}
                      projectId={project.id}
                      from={fromS}
                      to={toS}
                      returnTo={returnTo}
                      leadHours={leadNeed}
                      consultantHours={consNeed}
                    />
                    {data.allocations.some((x) => x.projectId === project.id && x.consultantId === r.id) && (
                      <form action={clearAllocations}>
                        <input type="hidden" name="projectId" value={project.id} />
                        <input type="hidden" name="consultantId" value={r.id} />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <button className="btn-danger">Remove</button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
