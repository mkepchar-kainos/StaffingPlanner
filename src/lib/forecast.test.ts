import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { impliedTargetPct, matchWorkers, normName, parseForecast } from "./forecast";

describe("name matching", () => {
  const people = [{ id: "1", name: "Bailey Dreyer" }, { id: "2", name: "José Álvarez" }];
  it("matches case, accents, order and 'Last, First'", () => {
    expect(normName("Dreyer, Bailey")).toBe("dreyer bailey".split(" ").reverse().join(" "));
    const m = matchWorkers(["bailey  dreyer", "Jose Alvarez", "Dreyer, Bailey"], people, {}, []);
    expect(m.map((x) => x.consultantId)).toEqual(["1", "2", "1"]);
  });
  it("uses aliases, ignores and suggests near misses", () => {
    const m = matchWorkers(["Baily Dreyer", "Zed Nobody", "Alias Person", "Skip Me"], people, { [normName("Alias Person")]: "2" }, [normName("Skip Me")]);
    expect(m[0]).toMatchObject({ status: "unmatched", suggestion: { id: "1" } });
    expect(m[1]).toMatchObject({ status: "unmatched", suggestion: undefined });
    expect(m[2]).toMatchObject({ status: "alias", consultantId: "2" });
    expect(m[3].status).toBe("ignored");
  });
});

describe("implied target", () => {
  it("derives capacity % from the file's available time", () => {
    const w = { name: "x", weeks: [{ week: "2026-12-14", forecast: 14.18, timeOff: 0, holidays: 0, available: 15.82, projects: [] }] };
    expect(impliedTargetPct(w)).toBe(75);
  });
});

const sample = "Kainos - Project Forecast Sample.xlsx";
describe.skipIf(!existsSync(sample))("sample workbook", () => {
  it("parses workers, weeks and project rows", () => {
    const p = parseForecast(readFileSync(sample));
    expect(p.workers.length).toBe(26);
    expect(p.weeks[0]).toBe("2026-12-14");
    const angel = p.workers.find((w) => w.name === "Angel Merheb")!;
    expect(angel.weeks[0]).toMatchObject({ forecast: 18, timeOff: 40, available: -22 });
    expect(angel.weeks[0].projects.some((x) => x.name.startsWith("Lyft") || x.name.startsWith("DataDirect"))).toBe(true);
    expect(angel.weeks[0].projects.some((x) => x.name === "(Blank)")).toBe(false);
  });
});
