import { Fragment } from "react";
import Link from "next/link";
import { addWeeks, mondayOf, parseIso, toIso, WEEK_HOURS, type WeekCell } from "@/lib/domain";
import { loadAvailability } from "@/lib/queries";
import { byName, getData } from "@/lib/store";
import { Empty, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

const COLORS = {
  over: "bg-red-500/90 text-white",
  on: "bg-sky-500/80 text-white",
  free: "bg-emerald-500/80 text-white",
  lots: "bg-emerald-300 text-emerald-950",
} as const;

function cellColor(c: WeekCell) {
  if (c.status === "over") return COLORS.over;
  if (c.status === "on") return COLORS.on;
  return c.available >= 16 ? COLORS.lots : COLORS.free;
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const start = sp.start && /^\d{4}-\d{2}-\d{2}$/.test(sp.start) ? mondayOf(parseIso(sp.start)) : mondayOf(new Date());
  const count = Math.min(26, Math.max(4, Number(sp.weeks) || 12));
  const weeks = Array.from({ length: count }, (_, i) => addWeeks(start, i));
  const skillFilter = sp.skill ?? "";
  const rows = loadAvailability(weeks.map(toIso));
  const skills = [...getData().skills].sort(byName);
  const shown = skillFilter ? rows.filter((r) => r.skills.includes(skillFilter)) : rows;
  const qs = (s: Date) => `?start=${toIso(s)}&weeks=${count}${skillFilter ? `&skill=${encodeURIComponent(skillFilter)}` : ""}`;

  return (
    <>
      <PageHeader title="Availability">
        <Link href={qs(addWeeks(start, -4))} className="btn-ghost">← 4 wks</Link>
        <Link href={qs(mondayOf(new Date()))} className="btn-ghost">Today</Link>
        <Link href={qs(addWeeks(start, 4))} className="btn-ghost">4 wks →</Link>
      </PageHeader>

      <form className="card mb-4 flex flex-wrap items-end gap-3">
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
          <span className={`rounded px-2 py-1 ${COLORS.lots}`}>16h+ free</span>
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
                  <th key={toIso(w)} className="th text-center whitespace-nowrap">
                    {w.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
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
                    const tip = `${c.week}: ${fmt(c.allocated)}h of ${fmt(c.capacity)}h target (${c.utilizationPct}% of 40h)\n` + d.map((x) => `${x.project}: ${x.hours}h`).join("\n");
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
