import type { ModuleId } from "./modules";
import { byName, getData, skillNames } from "./store";
import { capacityHours, weekCellForCapacity, type WeekCell, type MatchInput } from "./domain";

export function loadAvailability(m: ModuleId, weekIsos: string[]) {
  const d = getData(m);
  const first = weekIsos[0];
  const last = weekIsos[weekIsos.length - 1];
  const allocs = d.allocations.filter((a) => a.weekStart >= first && a.weekStart <= last);
  const forecasts = (d.forecasts ?? []).filter((f) => f.weekStart >= first && f.weekStart <= last);
  return d.consultants
    .filter((c) => c.active)
    .sort(byName)
    .map((c) => {
      const mine = allocs.filter((a) => a.consultantId === c.id);
      const fc = new Map(forecasts.filter((f) => f.consultantId === c.id).map((f) => [f.weekStart, f]));
      const cells: WeekCell[] = weekIsos.map((w) => {
        const f = fc.get(w);
        const app = mine.filter((a) => a.weekStart === w).reduce((s, a) => s + a.hours, 0);
        // Imported forecast supplies capacity (net of time off/holidays) and already-forecast hours; app staffing is added on top
        return weekCellForCapacity(f ? Math.max(0, f.capacity) : capacityHours(c.utilizationTarget), (f?.forecast ?? 0) + app, w);
      });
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
      const forecastProjects = new Map<string, Record<string, number>>();
      const leave: Record<string, { timeOff: number; holidays: number }> = {};
      for (const f of fc.values()) {
        for (const p of f.projects) {
          (detail[f.weekStart] ??= []).push({ project: `${p.name} (forecast)`, hours: p.hours });
          const e = forecastProjects.get(p.name) ?? {};
          e[f.weekStart] = p.hours;
          forecastProjects.set(p.name, e);
        }
        if (f.timeOff > 0 || f.holidays > 0) leave[f.weekStart] = { timeOff: f.timeOff, holidays: f.holidays };
      }
      return {
        id: c.id, name: c.name, target: c.utilizationTarget, skills: skillNames(d, c.skillIds), cells, detail,
        projects: [...projects.values()].sort((a, b) => a.name.localeCompare(b.name)),
        forecastProjects: [...forecastProjects.entries()].map(([name, weekly]) => ({ name, weekly })).sort((a, b) => a.name.localeCompare(b.name)),
        leave,
      };
    });
}

export function loadMatchInputs(m: ModuleId, weekIsos: string[]): MatchInput[] {
  return loadAvailability(m, weekIsos).map((r) => ({
    id: r.id,
    name: r.name,
    targetPct: r.target,
    skills: r.skills,
    // Fold any imported capacity difference into "allocated" so matching sees the true free hours
    allocatedByWeek: Object.fromEntries(r.cells.map((c) => [c.week, capacityHours(r.target) - c.available])),
  }));
}
