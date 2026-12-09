"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mutate, newId } from "@/lib/store";
import { getModule } from "@/lib/module-server";
import { mondayOf, parseIso, toIso, weeksBetween } from "@/lib/domain";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");

const consultantSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Valid email required"),
  utilizationTarget: z.coerce.number().int().min(0).max(100),
});

const projectSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required"),
    client: z.string().trim().min(1, "Client is required"),
    startDate: dateStr,
    endDate: dateStr,
    status: z.enum(["PIPELINE", "CONFIRMED", "ACTIVE"]),
    totalLeadHours: z.coerce.number().min(0, "Lead hours must be ≥ 0"),
    totalConsultantHours: z.coerce.number().min(0, "Consultant hours must be ≥ 0"),
    notes: z.string().optional(),
  })
  .refine((p) => p.endDate >= p.startDate, "End date must be on/after start date");

const allocationSchema = z
  .object({
    consultantId: z.string().min(1),
    projectId: z.string().min(1),
    role: z.enum(["LEAD", "CONSULTANT"]).optional(),
    from: dateStr,
    to: dateStr,
    hours: z.coerce.number().min(0).max(80),
  })
  .refine((a) => a.to >= a.from, "'To' must be on/after 'From'");

function fail(path: string, error: unknown): never {
  const msg = error instanceof z.ZodError ? error.issues.map((i) => i.message).join("; ") : String(error);
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);
}

const done = (path: string): never => {
  revalidatePath("/", "layout");
  redirect(path);
};

export async function saveConsultant(fd: FormData) {
  const id = (fd.get("id") as string) || null;
  const back = id ? `/consultants/${id}` : "/consultants/new";
  const parsed = consultantSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) fail(back, parsed.error);
  const skillIds = fd.getAll("skills") as string[];
  const data = { ...parsed.data!, active: fd.get("active") === "on", skillIds };
  const result = mutate(await getModule(), (d) => {
    if (d.consultants.some((c) => c.id !== id && c.email.toLowerCase() === data.email.toLowerCase())) return { error: "Email already in use" };
    if (id) {
      const c = d.consultants.find((x) => x.id === id);
      if (!c) return { error: "Consultant not found" };
      Object.assign(c, data);
      return { id };
    }
    const nid = newId();
    d.consultants.push({ id: nid, ...data });
    return { id: nid };
  });
  if ("error" in result) fail(back, result.error);
  done(`/consultants/${result.id}`);
}

export async function deleteConsultant(fd: FormData) {
  const id = fd.get("id") as string;
  mutate(await getModule(), (d) => {
    d.consultants = d.consultants.filter((c) => c.id !== id);
    d.allocations = d.allocations.filter((a) => a.consultantId !== id);
  });
  done("/consultants");
}

export async function saveProject(fd: FormData) {
  const id = (fd.get("id") as string) || null;
  const back = id ? `/projects/${id}` : "/projects/new";
  const parsed = projectSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) fail(back, parsed.error);
  const p = parsed.data!;
  const data = { name: p.name, client: p.client, status: p.status, notes: p.notes || null, startDate: p.startDate, endDate: p.endDate, totalLeadHours: p.totalLeadHours, totalConsultantHours: p.totalConsultantHours, skillIds: fd.getAll("skills") as string[] };
  const savedId = mutate(await getModule(), (d) => {
    if (id) {
      const x = d.projects.find((q) => q.id === id);
      if (x) Object.assign(x, data);
      return id;
    }
    const nid = newId();
    d.projects.push({ id: nid, ...data });
    return nid;
  });
  done(`/projects/${savedId}`);
}

export async function deleteProject(fd: FormData) {
  const id = fd.get("id") as string;
  mutate(await getModule(), (d) => {
    d.projects = d.projects.filter((p) => p.id !== id);
    d.allocations = d.allocations.filter((a) => a.projectId !== id);
  });
  done("/projects");
}

export async function saveAllocation(fd: FormData) {
  const rt = fd.get("returnTo");
  const back = typeof rt === "string" && /^\/(?![/\\])/.test(rt) ? rt : `/projects/${fd.get("projectId")}`;
  const parsed = allocationSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) fail(back, parsed.error);
  const a = parsed.data!;
  const weeks = weeksBetween(parseIso(a.from), parseIso(a.to)).map((w) => toIso(mondayOf(w)));
  mutate(await getModule(), (d) => {
    const role = a.role ?? d.allocations.find((x) => x.consultantId === a.consultantId && x.projectId === a.projectId)?.role ?? "CONSULTANT";
    const proj = d.projects.find((x) => x.id === a.projectId);
    const total = proj ? (role === "LEAD" ? proj.totalLeadHours : proj.totalConsultantHours) : 0;
    // Cap at the project's total for this role; trailing weeks get the remainder so nothing is over-allocated
    let remaining = total > 0
      ? total - d.allocations
        .filter((x) => x.projectId === a.projectId && x.role === role && !(x.consultantId === a.consultantId && weeks.includes(x.weekStart)))
        .reduce((s, x) => s + x.hours, 0)
      : Infinity;
    for (const w of weeks) {
      const hours = a.hours === 0 ? 0 : Math.round(Math.max(0, Math.min(a.hours, remaining)) * 100) / 100;
      remaining -= hours;
      const i = d.allocations.findIndex((x) => x.consultantId === a.consultantId && x.projectId === a.projectId && x.weekStart === w);
      if (hours === 0) {
        if (i >= 0) d.allocations.splice(i, 1);
      } else if (i >= 0) {
        d.allocations[i].hours = hours;
        d.allocations[i].role = role;
      } else d.allocations.push({ id: newId(), consultantId: a.consultantId, projectId: a.projectId, weekStart: w, hours, role });
    }
  });
  done(back);
}

export async function setProjectRoles(fd: FormData) {
  const projectId = fd.get("projectId") as string;
  const roles = new Map<string, "LEAD" | "CONSULTANT">();
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("role_")) continue;
    const r = z.enum(["LEAD", "CONSULTANT"]).safeParse(v);
    if (!r.success) fail(`/projects/${projectId}`, r.error);
    roles.set(k.slice(5), r.data!);
  }
  mutate(await getModule(), (d) => {
    for (const a of d.allocations) {
      const r = a.projectId === projectId ? roles.get(a.consultantId) : undefined;
      if (r) a.role = r;
    }
  });
  done(`/projects/${projectId}`);
}

export async function clearAllocations(fd: FormData) {
  const projectId = fd.get("projectId") as string;
  const consultantId = fd.get("consultantId") as string;
  const rt = fd.get("returnTo");
  const back = typeof rt === "string" && /^\/(?![/\\])/.test(rt) ? rt : `/projects/${projectId}`;
  mutate(await getModule(), (d) => {
    d.allocations = d.allocations.filter((a) => !(a.projectId === projectId && a.consultantId === consultantId));
  });
  done(back);
}

export async function addSkill(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim();
  if (!name) fail("/skills", "Skill name is required");
  mutate(await getModule(), (d) => {
    if (!d.skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) d.skills.push({ id: newId(), name });
  });
  done("/skills");
}

export async function deleteSkill(fd: FormData) {
  const id = fd.get("id") as string;
  mutate(await getModule(), (d) => {
    d.skills = d.skills.filter((s) => s.id !== id);
    for (const c of d.consultants) c.skillIds = c.skillIds.filter((s) => s !== id);
    for (const p of d.projects) p.skillIds = p.skillIds.filter((s) => s !== id);
  });
  done("/skills");
}
