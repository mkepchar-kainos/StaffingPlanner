import { prisma } from "./db";
import { toIso, weekCell, type WeekCell, type MatchInput } from "./domain";

export async function loadAvailability(weeks: Date[]) {
  const consultants = await prisma.consultant.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    include: { skills: { include: { skill: true } } },
  });
  const allocs = await prisma.allocation.findMany({
    where: { weekStart: { gte: weeks[0], lte: weeks[weeks.length - 1] } },
    include: { project: true },
  });
  const weekIsos = weeks.map(toIso);
  return consultants.map((c) => {
    const mine = allocs.filter((a) => a.consultantId === c.id);
    const cells: WeekCell[] = weekIsos.map((w) =>
      weekCell(c.utilizationTarget, mine.filter((a) => toIso(a.weekStart) === w).reduce((s, a) => s + a.hours, 0), w),
    );
    const detail: Record<string, { project: string; hours: number }[]> = {};
    for (const a of mine) (detail[toIso(a.weekStart)] ??= []).push({ project: a.project.name, hours: a.hours });
    return { id: c.id, name: c.name, target: c.utilizationTarget, skills: c.skills.map((s) => s.skill.name), cells, detail };
  });
}

export async function loadMatchInputs(weeks: Date[]): Promise<MatchInput[]> {
  const rows = await loadAvailability(weeks);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    targetPct: r.target,
    skills: r.skills,
    allocatedByWeek: Object.fromEntries(r.cells.map((c) => [c.week, c.allocated])),
  }));
}
