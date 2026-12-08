import { describe, expect, it } from "vitest";
import { capacityHours, hoursSummary, matchConsultants, mondayOf, suggestWeeklyHours, toIso, weekCell, weeksBetween, parseIso, type MatchInput } from "./domain";

describe("suggestWeeklyHours", () => {
  it("spreads remaining hours evenly, rounded up to 0.5h", () => {
    expect(suggestWeeklyHours(100, 8)).toBe(12.5);
    expect(suggestWeeklyHours(100, 7)).toBe(14.5);
  });
  it("returns 0 with nothing remaining or no weeks, and caps at 80", () => {
    expect(suggestWeeklyHours(-5, 4)).toBe(0);
    expect(suggestWeeklyHours(100, 0)).toBe(0);
    expect(suggestWeeklyHours(1000, 1)).toBe(80);
  });
});

describe("dates", () => {
  it("finds Monday for any weekday incl. Sunday", () => {
    expect(toIso(mondayOf(parseIso("2026-12-09")))).toBe("2026-12-07");
    expect(toIso(mondayOf(parseIso("2026-12-13")))).toBe("2026-12-07");
    expect(toIso(mondayOf(parseIso("2026-12-07")))).toBe("2026-12-07");
  });
  it("lists overlapping weeks", () => {
    const w = weeksBetween(parseIso("2026-12-09"), parseIso("2026-12-22")).map(toIso);
    expect(w).toEqual(["2026-12-07", "2026-12-14", "2026-12-21"]);
  });
});

describe("capacity", () => {
  it("computes capacity from target pct of 40h", () => {
    expect(capacityHours(85)).toBe(34);
  });
  it("flags under/on/over", () => {
    expect(weekCell(80, 20, "w").status).toBe("under");
    expect(weekCell(80, 32, "w").status).toBe("on");
    const over = weekCell(80, 38, "w");
    expect(over.status).toBe("over");
    expect(over.available).toBe(-6);
    expect(over.utilizationPct).toBe(95);
  });
});

describe("hoursSummary", () => {
  it("computes remaining and flags over-staffing", () => {
    expect(hoursSummary(200, 50)).toEqual({ total: 200, staffed: 50, remaining: 150, pct: 25, over: false });
    const o = hoursSummary(100, 130);
    expect(o.remaining).toBe(-30);
    expect(o.over).toBe(true);
    expect(hoursSummary(0, 0).pct).toBe(0);
  });
});

describe("matching", () => {
  const weeks = ["2026-12-07", "2026-12-14"];
  const people: MatchInput[] = [
    { id: "a", name: "A", targetPct: 80, skills: ["HCM", "Studio"], allocatedByWeek: { "2026-12-07": 10 } },
    { id: "b", name: "B", targetPct: 80, skills: ["HCM"], allocatedByWeek: {} },
    { id: "c", name: "C", targetPct: 50, skills: ["HCM", "Studio"], allocatedByWeek: { "2026-12-14": 20 } },
  ];
  it("ranks by skills then availability and reports gaps", () => {
    const r = matchConsultants(people, ["HCM", "Studio"], weeks, 20);
    expect(r[0].id).toBe("a");
    expect(r.find((x) => x.id === "b")!.missingSkills).toEqual(["Studio"]);
    expect(r.find((x) => x.id === "a")!.fitsHours).toBe(true);
    expect(r.find((x) => x.id === "c")!.fitsHours).toBe(false);
    expect(r.find((x) => x.id === "c")!.minAvailable).toBe(0);
  });
  it("treats no required skills as full coverage", () => {
    expect(matchConsultants(people, [], weeks, 10)[0].skillCoveragePct).toBe(100);
  });
});
