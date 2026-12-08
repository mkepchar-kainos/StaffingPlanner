import Papa from "papaparse";
import { z } from "zod";
import { prisma } from "./db";
import { mondayOf, parseIso } from "./domain";

export type ImportKind = "consultants" | "projects" | "allocations";

export const TEMPLATES: Record<ImportKind, string> = {
  consultants: "name,email,utilization_target,skills\nAlice Murphy,alice@example.com,80,Studio;HCM;Orchestrate\n",
  projects: "name,client,start_date,end_date,status,skills\nPayroll Integrations,Acme Corp,2026-01-05,2026-06-26,CONFIRMED,Third Party Payroll;Studio\n",
  allocations: "consultant_email,project_name,week_start,hours\nalice@example.com,Payroll Integrations,2026-01-05,20\n",
};

export interface ImportResult {
  ok: boolean;
  imported: number;
  errors: string[];
}

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");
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
    status: z.enum(["PIPELINE", "CONFIRMED", "ACTIVE"]).default("PIPELINE"),
    skills: z.string().optional(),
  })
  .refine((r) => r.end_date >= r.start_date, "end_date before start_date");
const allocationRow = z.object({
  consultant_email: z.string().trim().email(),
  project_name: z.string().trim().min(1),
  week_start: date,
  hours: z.coerce.number().min(0).max(80),
});

const schemas = { consultants: consultantRow, projects: projectRow, allocations: allocationRow } as const;

/** Validates all rows first; nothing is written unless every row is valid. */
export async function importCsv(kind: ImportKind, text: string): Promise<ImportResult> {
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

  const skillId = async (name: string) => (await prisma.skill.upsert({ where: { name }, create: { name }, update: {} })).id;

  if (kind === "consultants") {
    for (const r of rows as z.infer<typeof consultantRow>[]) {
      const ids = await Promise.all(splitSkills(r.skills).map(skillId));
      const data = { name: r.name, utilizationTarget: r.utilization_target };
      await prisma.consultant.upsert({
        where: { email: r.email },
        create: { ...data, email: r.email, skills: { create: ids.map((id) => ({ skillId: id })) } },
        update: { ...data, skills: { deleteMany: {}, create: ids.map((id) => ({ skillId: id })) } },
      });
    }
  } else if (kind === "projects") {
    for (const r of rows as z.infer<typeof projectRow>[]) {
      const ids = await Promise.all(splitSkills(r.skills).map(skillId));
      const data = { client: r.client, status: r.status, startDate: parseIso(r.start_date), endDate: parseIso(r.end_date) };
      const existing = await prisma.project.findFirst({ where: { name: r.name, client: r.client } });
      if (existing) await prisma.project.update({ where: { id: existing.id }, data: { ...data, skills: { deleteMany: {}, create: ids.map((id) => ({ skillId: id })) } } });
      else await prisma.project.create({ data: { name: r.name, ...data, skills: { create: ids.map((id) => ({ skillId: id })) } } });
    }
  } else {
    const [consultants, projects] = await Promise.all([prisma.consultant.findMany(), prisma.project.findMany()]);
    const cByEmail = new Map(consultants.map((c) => [c.email.toLowerCase(), c.id]));
    const pByName = new Map(projects.map((p) => [p.name.toLowerCase(), p.id]));
    const list = rows as z.infer<typeof allocationRow>[];
    list.forEach((r, i) => {
      if (!cByEmail.has(r.consultant_email.toLowerCase())) errors.push(`Row ${i + 2}: unknown consultant ${r.consultant_email}`);
      if (!pByName.has(r.project_name.toLowerCase())) errors.push(`Row ${i + 2}: unknown project ${r.project_name}`);
    });
    if (errors.length) return { ok: false, imported: 0, errors };
    for (const r of list) {
      const key = { consultantId: cByEmail.get(r.consultant_email.toLowerCase())!, projectId: pByName.get(r.project_name.toLowerCase())!, weekStart: mondayOf(parseIso(r.week_start)) };
      if (r.hours === 0) await prisma.allocation.deleteMany({ where: key });
      else await prisma.allocation.upsert({ where: { consultantId_projectId_weekStart: key }, create: { ...key, hours: r.hours }, update: { hours: r.hours } });
    }
  }
  return { ok: true, imported: rows.length, errors: [] };
}
