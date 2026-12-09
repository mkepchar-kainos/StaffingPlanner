export const WEEK_HOURS = 40;
const DAY = 86_400_000;

export function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function parseIso(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${m}-${d}-${y}`;
}

export function mondayOf(d: Date): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = (x.getUTCDay() + 6) % 7;
  return new Date(x.getTime() - dow * DAY);
}

export function addWeeks(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 7 * DAY);
}

/** Mondays of every week overlapping [start, end]. */
export function weeksBetween(start: Date, end: Date): Date[] {
  const out: Date[] = [];
  for (let w = mondayOf(start); w.getTime() <= end.getTime(); w = addWeeks(w, 1)) out.push(w);
  return out;
}

export function capacityHours(targetPct: number): number {
  return (WEEK_HOURS * targetPct) / 100;
}

export interface HoursSummary {
  total: number;
  staffed: number;
  remaining: number;
  pct: number;
  over: boolean;
}

/** Budgeted hours vs. hours staffed so far. Remaining goes negative when over-staffed. */
export function hoursSummary(total: number, staffed: number): HoursSummary {
  return {
    total,
    staffed,
    remaining: total - staffed,
    pct: total > 0 ? Math.round((staffed / total) * 1000) / 10 : 0,
    over: staffed > total + 0.01,
  };
}

export type WeekStatus = "under" | "on" | "over";

/** Even weekly pace to burn `remaining` hours across `weeks`, rounded up to the nearest 0.5h. */
export function suggestWeeklyHours(remaining: number, weeks: number): number {
  if (weeks <= 0 || remaining <= 0) return 0;
  return Math.min(80, Math.ceil((remaining / weeks) * 2) / 2);
}

export interface WeekCell {
  week: string;
  allocated: number;
  capacity: number;
  available: number;
  utilizationPct: number;
  status: WeekStatus;
}

export function weekCell(targetPct: number, allocated: number, week: string): WeekCell {
  return weekCellForCapacity(capacityHours(targetPct), allocated, week);
}

export function weekCellForCapacity(capacity: number, allocated: number, week: string): WeekCell {
  const available = capacity - allocated;
  const status: WeekStatus = available < -0.01 ? "over" : available > 0.01 ? "under" : "on";
  return {
    week,
    allocated,
    capacity,
    available,
    utilizationPct: Math.round((allocated / WEEK_HOURS) * 1000) / 10,
    status,
  };
}

export interface MatchInput {
  id: string;
  name: string;
  targetPct: number;
  skills: string[];
  /** allocated hours by week ISO string */
  allocatedByWeek: Record<string, number>;
}

export interface MatchResult {
  id: string;
  name: string;
  matchedSkills: string[];
  missingSkills: string[];
  skillCoveragePct: number;
  minAvailable: number;
  avgAvailable: number;
  fitsHours: boolean;
  weeklyAvailable: Record<string, number>;
  score: number;
}

export function matchConsultants(
  consultants: MatchInput[],
  requiredSkills: string[],
  weeks: string[],
  hoursPerWeek: number,
): MatchResult[] {
  const req = new Set(requiredSkills);
  const results = consultants.map((c): MatchResult => {
    const have = new Set(c.skills);
    const matchedSkills = requiredSkills.filter((s) => have.has(s));
    const missingSkills = requiredSkills.filter((s) => !have.has(s));
    const skillCoveragePct = req.size ? (matchedSkills.length / req.size) * 100 : 100;
    const cap = capacityHours(c.targetPct);
    const weeklyAvailable: Record<string, number> = {};
    for (const w of weeks) weeklyAvailable[w] = cap - (c.allocatedByWeek[w] ?? 0);
    const vals = weeks.map((w) => weeklyAvailable[w]);
    const minAvailable = vals.length ? Math.min(...vals) : cap;
    const avgAvailable = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : cap;
    const fitsHours = minAvailable >= hoursPerWeek;
    const availabilityPct = hoursPerWeek > 0 ? Math.max(0, Math.min(1, avgAvailable / hoursPerWeek)) * 100 : 100;
    const score = Math.round(skillCoveragePct * 0.6 + availabilityPct * 0.4);
    return { id: c.id, name: c.name, matchedSkills, missingSkills, skillCoveragePct, minAvailable, avgAvailable, fitsHours, weeklyAvailable, score };
  });
  return results.sort((a, b) => b.score - a.score || b.avgAvailable - a.avgAvailable || a.name.localeCompare(b.name));
}
