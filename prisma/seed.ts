import { PrismaClient } from "@prisma/client";
import { addWeeks, mondayOf } from "../src/lib/domain";

const prisma = new PrismaClient();

const SKILLS = [
  "Integration Lead", "Integration Architect", "Studio", "Third Party Payroll", "Benefits",
  "Orchestrate", "BIRT", "Paradox", "PSA", "Financials", "HCM",
];

const CONSULTANTS: [string, number, string[]][] = [
  ["Alice Murphy", 80, ["Integration Lead", "Integration Architect", "Studio", "HCM", "Orchestrate"]],
  ["Ben Carter", 85, ["Studio", "BIRT", "Financials", "HCM"]],
  ["Chloe Nguyen", 75, ["Third Party Payroll", "Benefits", "HCM", "Studio"]],
  ["Dev Patel", 90, ["Orchestrate", "Paradox", "PSA", "Studio"]],
  ["Emma Walsh", 70, ["Integration Architect", "Financials", "PSA", "BIRT"]],
];

async function main() {
  await prisma.allocation.deleteMany();
  await prisma.projectSkill.deleteMany();
  await prisma.consultantSkill.deleteMany();
  await prisma.project.deleteMany();
  await prisma.consultant.deleteMany();
  await prisma.skill.deleteMany();

  const skills = new Map<string, string>();
  for (const name of SKILLS) skills.set(name, (await prisma.skill.create({ data: { name } })).id);

  const people = new Map<string, string>();
  for (const [name, utilizationTarget, sk] of CONSULTANTS) {
    const c = await prisma.consultant.create({
      data: {
        name,
        utilizationTarget,
        email: `${name.split(" ")[0].toLowerCase()}@example.com`,
        skills: { create: sk.map((s) => ({ skillId: skills.get(s)! })) },
      },
    });
    people.set(name, c.id);
  }

  const start = mondayOf(new Date());
  const projects: [string, string, number, number, string, string[], [string, number][]][] = [
    ["Payroll Integrations", "Acme Corp", 0, 11, "ACTIVE", ["Third Party Payroll", "Studio"], [["Chloe Nguyen", 24], ["Alice Murphy", 12]]],
    ["HCM Core Rollout", "Globex", 2, 20, "CONFIRMED", ["HCM", "Integration Architect"], [["Emma Walsh", 20], ["Ben Carter", 16]]],
    ["Financials Reporting", "Initech", 6, 17, "PIPELINE", ["Financials", "BIRT"], []],
  ];
  for (const [name, client, s, e, status, req, alloc] of projects) {
    const p = await prisma.project.create({
      data: {
        name, client, status,
        startDate: addWeeks(start, s), endDate: addWeeks(start, e),
        skills: { create: req.map((r) => ({ skillId: skills.get(r)! })) },
      },
    });
    for (const [who, hours] of alloc) {
      await prisma.allocation.createMany({
        data: Array.from({ length: e - s + 1 }, (_, i) => ({
          consultantId: people.get(who)!, projectId: p.id, weekStart: addWeeks(start, s + i), hours,
        })),
      });
    }
  }
  console.log("Seeded.");
}

main().finally(() => prisma.$disconnect());
