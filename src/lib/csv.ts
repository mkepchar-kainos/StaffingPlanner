import Papa from "papaparse";
import { z } from "zod";
import { mutate, newId, type Data } from "./store";
import type { ModuleId } from "./modules";
import { mondayOf, parseIso, toIso } from "./domain";

export type ImportKind = "consultants" | "projects" | "allocations";

export const TEMPLATES: Record<ImportKind, string> = {
  consultants: "name,email,utilization_target,skills\nAlice Murphy,alice@example.com,80,Studio;HCM;Orchestrate\n",
  projects: "name,client,start_date,end_date,status,total_lead_hours,total_consultant_hours,skills\nPayroll Integrations,Acme Corp,2026-01-05,2026-06-26,CONFIRMED,300,900,Third Party Payroll;Studio\n",
  allocations: "consultant_email,project_name,week_start,hours,role\nalice@example.com,Payroll Integrations,2026-01-05,20,LEAD\n",
};

export interface ImportResult {
  ok: boolean;
  imported: number;
  errors: string[];
}

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : typeof v === "string" ? v.trim().toUpperCase() : v);
const splitSkills = (s: string | undefined) => (s ?? "").split(/[;|]/).map((x) => x.trim()).filter(Boolean);

const consultantRow = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().email(),
  utilization_target: z.coerce.number().int().min(0).max(100),
  skills: z.string().optional(),
});
const projectRow = z
  .object({
    name: z.string().trim().min(1),
    client: z.string().trim().min(1),
    start_date: date,
    end_date: date,
    status: z.preprocess(blankToUndefined, z.enum(["PIPELINE", "CONFIRMED", "ACTIVE"]).default("PIPELINE")),
    total_lead_hours: z.coerce.number().min(0).default(0),
    total_consultant_hours: z.coerce.number().min(0).default(0),
    skills: z.string().optional(),
  })
  .refine((r) => r.end_date >= r.start_date, "end_date before start_date");
const allocationRow = z.object({
  consultant_email: z.string().trim().email(),
  project_name: z.string().trim().min(1),
  week_start: date,
  hours: z.coerce.number().min(0).max(80),
  role: z.preprocess(blankToUndefined, z.enum(["LEAD", "CONSULTANT"]).default("CONSULTANT")),
});

const schemas = { consultants: consultantRow, projects: projectRow, allocations: allocationRow } as const;

function skillId(d: Data, name: string) {
  const found = d.skills.find((s) => s.name.toLowerCase() === name.toLowerCase());
  if (found) return found.id;
  const s = { id: newId(), name };
  d.skills.push(s);
  return s.id;
}

/** Validates all rows first; nothing is written unless every row is valid. */
export async function importCsv(m: ModuleId, kind: ImportKind, text: string): Promise<ImportResult> {
  const parsed = Papa.parse<Record<string, string>>(text.trim(), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase() });
  const errors = parsed.errors.map((e) => `Row ${(e.row ?? 0) + 2}: ${e.message}`);
  const rows: z.infer<(typeof schemas)[ImportKind]>[] = [];
  parsed.data.forEach((raw, i) => {
    const r = schemas[kind].safeParse(raw);
    if (r.success) rows.push(r.data);
    else errors.push(`Row ${i + 2}: ${r.error.issues.map((x) => `${x.path.join(".") || "row"} ${x.message}`).join("; ")}`);
  });
  if (rows.length === 0 && errors.length === 0) errors.push("File has no data rows");
  if (errors.length) return { ok: false, imported: 0, errors };

  const failure = mutate(m, (d): string[] | null => {
    if (kind === "consultants") {
      for (const r of rows as z.infer<typeof consultantRow>[]) {
        const skillIds = splitSkills(r.skills).map((s) => skillId(d, s));
        const data = { name: r.name, utilizationTarget: r.utilization_target, skillIds };
        const existing = d.consultants.find((c) => c.email.toLowerCase() === r.email.toLowerCase());
        if (existing) Object.assign(existing, data);
        else d.consultants.push({ id: newId(), email: r.email, active: true, ...data });
      }
    } else if (kind === "projects") {
      for (const r of rows as z.infer<typeof projectRow>[]) {
        const skillIds = splitSkills(r.skills).map((s) => skillId(d, s));
        const data = { client: r.client, status: r.status, startDate: r.start_date, endDate: r.end_date, totalLeadHours: r.total_lead_hours, totalConsultantHours: r.total_consultant_hours, skillIds };
        const existing = d.projects.find((p) => p.name === r.name && p.client === r.client);
        if (existing) Object.assign(existing, data);
        else d.projects.push({ id: newId(), name: r.name, notes: null, ...data });
      }
    } else {
      const list = rows as z.infer<typeof allocationRow>[];
      const errs: string[] = [];
      const cs = new Map(d.consultants.map((c) => [c.email.toLowerCase(), c.id]));
      const ps = new Map(d.projects.map((p) => [p.name.toLowerCase(), p.id]));
      list.forEach((r, i) => {
        if (!cs.has(r.consultant_email.toLowerCase())) errs.push(`Row ${i + 2}: unknown consultant ${r.consultant_email}`);
        if (!ps.has(r.project_name.toLowerCase())) errs.push(`Row ${i + 2}: unknown project ${r.project_name}`);
      });
      if (errs.length) return errs;
      for (const r of list) {
        const consultantId = cs.get(r.consultant_email.toLowerCase())!;
        const projectId = ps.get(r.project_name.toLowerCase())!;
        const weekStart = toIso(mondayOf(parseIso(r.week_start)));
        const i = d.allocations.findIndex((a) => a.consultantId === consultantId && a.projectId === projectId && a.weekStart === weekStart);
        if (r.hours === 0) {
          if (i >= 0) d.allocations.splice(i, 1);
        } else if (i >= 0) {
          d.allocations[i].hours = r.hours;
          d.allocations[i].role = r.role;
        } else d.allocations.push({ id: newId(), consultantId, projectId, weekStart, hours: r.hours, role: r.role });
      }
    }
    return null;
  });
  if (failure) return { ok: false, imported: 0, errors: failure };
  return { ok: true, imported: rows.length, errors: [] };
}
