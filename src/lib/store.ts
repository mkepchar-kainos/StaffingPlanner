import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";

export interface Consultant {
  id: string;
  name: string;
  email: string;
  /** % of a 40 hour week */
  utilizationTarget: number;
  active: boolean;
  skillIds: string[];
}
export interface Skill {
  id: string;
  name: string;
}
export interface Project {
  id: string;
  name: string;
  client: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  status: "PIPELINE" | "CONFIRMED" | "ACTIVE";
  notes: string | null;
  skillIds: string[];
  totalLeadHours: number;
  totalConsultantHours: number;
}
export type Role = "LEAD" | "CONSULTANT";
export interface Allocation {
  id: string;
  consultantId: string;
  projectId: string;
  weekStart: string; // Monday, YYYY-MM-DD
  hours: number;
  role: Role;
}
export interface Data {
  consultants: Consultant[];
  skills: Skill[];
  projects: Project[];
  allocations: Allocation[];
}

export const DEFAULT_SKILLS = [
  "Integration Lead", "Integration Architect", "Studio", "Third Party Payroll", "Benefits",
  "Orchestrate", "BIRT", "Paradox", "PSA", "Financials", "HCM",
];

export const newId = () => randomUUID();

const file = () => resolve(process.env.DATA_FILE ?? "data/db.json");

export function emptyData(): Data {
  return { consultants: [], skills: DEFAULT_SKILLS.map((name) => ({ id: newId(), name })), projects: [], allocations: [] };
}

export function getData(): Data {
  const f = file();
  if (!existsSync(f)) {
    const d = emptyData();
    saveData(d);
    return d;
  }
  const d = JSON.parse(readFileSync(f, "utf8")) as Data;
  // Fill fields added after the first release so older data files keep working
  for (const p of d.projects) {
    p.totalLeadHours ??= 0;
    p.totalConsultantHours ??= 0;
  }
  for (const a of d.allocations) a.role ??= "CONSULTANT";
  return d;
}

export function saveData(d: Data) {
  const f = file();
  mkdirSync(dirname(f), { recursive: true });
  const tmp = `${f}.tmp`;
  writeFileSync(tmp, JSON.stringify(d, null, 2));
  renameSync(tmp, f); // atomic replace so a crash never leaves a half-written file
}

/** Read-modify-write. Synchronous, so concurrent requests in one server process cannot interleave. */
export function mutate<T>(fn: (d: Data) => T): T {
  const d = getData();
  const result = fn(d);
  saveData(d);
  return result;
}

export const skillName = (d: Data, id: string) => d.skills.find((s) => s.id === id)?.name;
export const skillNames = (d: Data, ids: string[]) => ids.map((i) => skillName(d, i)).filter((n): n is string => !!n);
export const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);
