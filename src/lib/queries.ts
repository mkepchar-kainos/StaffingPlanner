import { byName, getData, skillNames } from "./store";
import { weekCell, type WeekCell, type MatchInput } from "./domain";

export function loadAvailability(weekIsos: string[]) {
  const d = getData();
  const first = weekIsos[0];
  const last = weekIsos[weekIsos.length - 1];
  const allocs = d.allocations.filter((a) => a.weekStart >= first && a.weekStart <= last);
  return d.consultants
    .filter((c) => c.active)
    .sort(byName)
    .map((c) => {
      const mine = allocs.filter((a) => a.consultantId === c.id);
      const cells: WeekCell[] = weekIsos.map((w) =>
        weekCell(c.utilizationTarget, mine.filter((a) => a.weekStart === w).reduce((s, a) => s + a.hours, 0), w),
      );
      const detail: Record<string, { project: string; hours: number }[]> = {};
      const projects = new Map<string, { id: string; name: string; client: string; weekly: Record<string, number> }>();
      for (const a of mine) {
        const p = d.projects.find((x) => x.id === a.projectId);
        (detail[a.weekStart] ??= []).push({ project: p?.name ?? "?", hours: a.hours });
        if (!p) continue;
        const e = projects.get(p.id) ?? { id: p.id, name: p.name, client: p.client, weekly: {} };
        e.weekly[a.weekStart] = a.hours;
        projects.set(p.id, e);
      }
      return {
        id: c.id, name: c.name, target: c.utilizationTarget, skills: skillNames(d, c.skillIds), cells, detail,
        projects: [...projects.values()].sort((a, b) => a.name.localeCompare(b.name)),
      };
    });
}

export function loadMatchInputs(weekIsos: string[]): MatchInput[] {
  return loadAvailability(weekIsos).map((r) => ({
    id: r.id,
    name: r.name,
    targetPct: r.target,
    skills: r.skills,
    allocatedByWeek: Object.fromEntries(r.cells.map((c) => [c.week, c.allocated])),
  }));
}
