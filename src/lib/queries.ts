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
      for (const a of mine) (detail[a.weekStart] ??= []).push({ project: d.projects.find((p) => p.id === a.projectId)?.name ?? "?", hours: a.hours });
      return { id: c.id, name: c.name, target: c.utilizationTarget, skills: skillNames(d, c.skillIds), cells, detail };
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
