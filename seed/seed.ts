import { addWeeks, mondayOf, toIso } from "../src/lib/domain";
import { DEFAULT_SKILLS, newId, saveData, type Allocation, type Data, type Role } from "../src/lib/store";

// Writes sample data to the JSON file (overwrites existing data).
const skills = DEFAULT_SKILLS.map((name) => ({ id: newId(), name }));
const sid = (n: string) => skills.find((s) => s.name === n)!.id;

const people: [string, number, string[]][] = [
  ["Alice Murphy", 80, ["Integration Lead", "Integration Architect", "Studio", "HCM", "Orchestrate"]],
  ["Ben Carter", 85, ["Studio", "BIRT", "Financials", "HCM"]],
  ["Chloe Nguyen", 75, ["Third Party Payroll", "Benefits", "HCM", "Studio"]],
  ["Dev Patel", 90, ["Orchestrate", "Paradox", "PSA", "Studio"]],
  ["Emma Walsh", 70, ["Integration Architect", "Financials", "PSA", "BIRT"]],
];
const consultants = people.map(([name, utilizationTarget, sk]) => ({
  id: newId(), name, utilizationTarget, active: true,
  email: `${name.split(" ")[0].toLowerCase()}@example.com`, skillIds: sk.map(sid),
}));
const cid = (n: string) => consultants.find((c) => c.name === n)!.id;

const start = mondayOf(new Date());
const defs: [string, string, number, number, "PIPELINE" | "CONFIRMED" | "ACTIVE", string[], number, number, [string, number, Role][]][] = [
  ["Payroll Integrations", "Acme Corp", 0, 11, "ACTIVE", ["Third Party Payroll", "Studio"], 144, 400, [["Alice Murphy", 12, "LEAD"], ["Chloe Nguyen", 24, "CONSULTANT"]]],
  ["HCM Core Rollout", "Globex", 2, 20, "CONFIRMED", ["HCM", "Integration Architect"], 320, 600, [["Emma Walsh", 20, "LEAD"], ["Ben Carter", 16, "CONSULTANT"]]],
  ["Financials Reporting", "Initech", 6, 17, "PIPELINE", ["Financials", "BIRT"], 200, 500, []],
];
const allocations: Allocation[] = [];
const projects = defs.map(([name, client, s, e, status, req, totalLeadHours, totalConsultantHours, alloc]) => {
  const id = newId();
  for (const [who, hours, role] of alloc)
    for (let i = s; i <= e; i++) allocations.push({ id: newId(), consultantId: cid(who), projectId: id, weekStart: toIso(addWeeks(start, i)), hours, role });
  return { id, name, client, status, notes: null, totalLeadHours, totalConsultantHours, startDate: toIso(addWeeks(start, s)), endDate: toIso(addWeeks(start, e)), skillIds: req.map(sid) };
});

const data: Data = { consultants, skills, projects, allocations };
saveData("integrations", data);
console.log("Seeded data/db.json");
