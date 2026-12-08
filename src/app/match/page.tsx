import Link from "next/link";
import { addWeeks, mondayOf, parseIso, toIso, weeksBetween, matchConsultants, hoursSummary } from "@/lib/domain";
import { Empty, HoursMeter, PageHeader } from "@/components/ui";
import { byName, getData, skillNames } from "@/lib/store";
import { loadMatchInputs } from "@/lib/queries";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export default async function MatchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const d = getData();
  const projects = [...d.projects].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const allSkills = [...d.skills].sort(byName);
  const project = projects.find((p) => p.id === one(sp.project));
  const submitted = one(sp.run) !== undefined || !!project;

  const fromParams = sp.skill === undefined ? undefined : ([] as string[]).concat(sp.skill);
  const skills = fromParams ?? (project ? skillNames(d, project.skillIds) : []);
  const startS = isDate(one(sp.start)) ? one(sp.start)! : project ? project.startDate : toIso(mondayOf(new Date()));
  const endS = isDate(one(sp.end)) ? one(sp.end)! : project ? project.endDate : toIso(addWeeks(mondayOf(new Date()), 11));
  const hours = Math.max(0, Number(one(sp.hours)) || 20);

  let results: ReturnType<typeof matchConsultants> = [];
  let weekIsos: string[] = [];
  if (submitted && endS >= startS) {
    const weeks = weeksBetween(parseIso(startS), parseIso(endS)).slice(0, 52);
    weekIsos = weeks.map(toIso);
    results = matchConsultants(loadMatchInputs(weekIsos), skills, weekIsos, hours);
  }

  return (
    <>
      <PageHeader title="Find consultants" />
      <form className="card mb-3 flex items-end gap-3">
        <div className="flex-1">
          <label className="label">Load skills &amp; dates from project</label>
          <select name="project" defaultValue={project?.id ?? ""} className="input">
            <option value="">— none —</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.client})</option>)}
          </select>
        </div>
        <button className="btn-ghost">Load</button>
      </form>
      {project && (() => {
        const sum = (role: "LEAD" | "CONSULTANT", total: number) =>
          hoursSummary(total, d.allocations.filter((a) => a.projectId === project.id && a.role === role).reduce((s, a) => s + a.hours, 0));
        return (
          <div className="card mb-3 grid gap-5 md:grid-cols-2">
            <HoursMeter label={`${project.name} – lead hours`} s={sum("LEAD", project.totalLeadHours)} />
            <HoursMeter label={`${project.name} – consultant hours`} s={sum("CONSULTANT", project.totalConsultantHours)} />
          </div>
        );
      })()}
      <form className="card mb-5 space-y-4">
        <input type="hidden" name="run" value="1" />
        <div className="grid gap-3 md:grid-cols-3">
          <div><label className="label">From</label><input type="date" name="start" defaultValue={startS} className="input" /></div>
          <div><label className="label">To</label><input type="date" name="end" defaultValue={endS} className="input" /></div>
          <div><label className="label">Hours / week needed</label><input type="number" name="hours" min={0} max={80} step={0.5} defaultValue={hours} className="input" /></div>
        </div>
        <div>
          <label className="label">Required skills</label>
          <div className="flex flex-wrap gap-2">
            {allSkills.map((s) => (
              <label key={s.id} className="cursor-pointer">
                <input type="checkbox" name="skill" value={s.name} defaultChecked={skills.includes(s.name)} className="peer sr-only" />
                <span className="inline-block rounded-full border border-slate-300 px-3 py-1 text-sm peer-checked:border-indigo-600 peer-checked:bg-indigo-600 peer-checked:text-white dark:border-slate-600">{s.name}</span>
              </label>
            ))}
          </div>
        </div>
        <button className="btn">Search</button>
      </form>

      {!submitted ? (
        <Empty>Pick a project or choose skills, dates and hours, then search.</Empty>
      ) : endS < startS ? (
        <Empty>End date must be on/after start date.</Empty>
      ) : results.length === 0 ? (
        <Empty>No active consultants found.</Empty>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">{weekIsos.length} weeks · need {hours}h/wk · skills: {skills.length ? skills.join(", ") : "any"}</p>
          {results.map((r) => (
            <div key={r.id} className="card flex flex-wrap items-center gap-4">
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
            </div>
          ))}
        </div>
      )}
    </>
  );
}
