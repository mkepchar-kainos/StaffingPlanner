"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { mondayOf, parseIso, weeksBetween } from "@/lib/domain";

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
    notes: z.string().optional(),
  })
  .refine((p) => p.endDate >= p.startDate, "End date must be on/after start date");

const allocationSchema = z
  .object({
    consultantId: z.string().min(1),
    projectId: z.string().min(1),
    from: dateStr,
    to: dateStr,
    hours: z.coerce.number().min(0).max(80),
  })
  .refine((a) => a.to >= a.from, "'To' must be on/after 'From'");

function fail(path: string, error: unknown): never {
  const msg = error instanceof z.ZodError ? error.issues.map((i) => i.message).join("; ") : String(error);
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);
}

export async function saveConsultant(fd: FormData) {
  const id = (fd.get("id") as string) || null;
  const back = id ? `/consultants/${id}` : "/consultants/new";
  const parsed = consultantSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) fail(back, parsed.error);
  const skillIds = fd.getAll("skills") as string[];
  const data = { ...parsed.data!, active: fd.get("active") === "on" };
  let savedId: string;
  try {
    if (id) {
      await prisma.consultant.update({ where: { id }, data: { ...data, skills: { deleteMany: {}, create: skillIds.map((skillId) => ({ skillId })) } } });
      savedId = id;
    } else {
      savedId = (await prisma.consultant.create({ data: { ...data, skills: { create: skillIds.map((skillId) => ({ skillId })) } } })).id;
    }
  } catch (e) {
    fail(back, (e as { code?: string }).code === "P2002" ? "Email already in use" : e);
  }
  revalidatePath("/", "layout");
  redirect(`/consultants/${savedId!}`);
}

export async function deleteConsultant(fd: FormData) {
  await prisma.consultant.delete({ where: { id: fd.get("id") as string } });
  revalidatePath("/", "layout");
  redirect("/consultants");
}

export async function saveProject(fd: FormData) {
  const id = (fd.get("id") as string) || null;
  const back = id ? `/projects/${id}` : "/projects/new";
  const parsed = projectSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) fail(back, parsed.error);
  const p = parsed.data!;
  const skillIds = fd.getAll("skills") as string[];
  const data = { name: p.name, client: p.client, status: p.status, notes: p.notes || null, startDate: parseIso(p.startDate), endDate: parseIso(p.endDate) };
  let savedId: string;
  if (id) {
    await prisma.project.update({ where: { id }, data: { ...data, skills: { deleteMany: {}, create: skillIds.map((skillId) => ({ skillId })) } } });
    savedId = id;
  } else {
    savedId = (await prisma.project.create({ data: { ...data, skills: { create: skillIds.map((skillId) => ({ skillId })) } } })).id;
  }
  revalidatePath("/", "layout");
  redirect(`/projects/${savedId}`);
}

export async function deleteProject(fd: FormData) {
  await prisma.project.delete({ where: { id: fd.get("id") as string } });
  revalidatePath("/", "layout");
  redirect("/projects");
}

export async function saveAllocation(fd: FormData) {
  const projectId = fd.get("projectId") as string;
  const back = `/projects/${projectId}`;
  const parsed = allocationSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) fail(back, parsed.error);
  const a = parsed.data!;
  for (const w of weeksBetween(parseIso(a.from), parseIso(a.to))) {
    const key = { consultantId: a.consultantId, projectId: a.projectId, weekStart: mondayOf(w) };
    if (a.hours === 0) await prisma.allocation.deleteMany({ where: key });
    else await prisma.allocation.upsert({ where: { consultantId_projectId_weekStart: key }, create: { ...key, hours: a.hours }, update: { hours: a.hours } });
  }
  revalidatePath("/", "layout");
  redirect(back);
}

export async function clearAllocations(fd: FormData) {
  const projectId = fd.get("projectId") as string;
  await prisma.allocation.deleteMany({ where: { projectId, consultantId: fd.get("consultantId") as string } });
  revalidatePath("/", "layout");
  redirect(`/projects/${projectId}`);
}

export async function addSkill(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim();
  if (!name) fail("/skills", "Skill name is required");
  await prisma.skill.upsert({ where: { name }, create: { name }, update: {} });
  revalidatePath("/", "layout");
  redirect("/skills");
}

export async function deleteSkill(fd: FormData) {
  await prisma.skill.delete({ where: { id: fd.get("id") as string } });
  revalidatePath("/", "layout");
  redirect("/skills");
}
