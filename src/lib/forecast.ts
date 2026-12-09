import * as XLSX from "xlsx";
import { mondayOf, toIso, WEEK_HOURS } from "./domain";

export interface ParsedWeek {
  week: string; // Monday, YYYY-MM-DD
  forecast: number;
  timeOff: number;
  holidays: number;
  /** "Available Time" from the file: capacity − forecast − time off − holidays */
  available: number;
  projects: { name: string; hours: number }[];
}
export interface ParsedWorker {
  name: string;
  weeks: ParsedWeek[];
}
export interface ParsedForecast {
  workers: ParsedWorker[];
  weeks: string[];
}

const num = (v: unknown): number => {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return 0;
  const s = v.replace(/,/g, "").trim();
  const n = Number(s.replace(/^\((.*)\)$/, "-$1"));
  return Number.isFinite(n) ? n : 0;
};

function parseDate(v: unknown): Date | null {
  if (v instanceof Date) return new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()));
  if (typeof v === "number") {
    const p = XLSX.SSF.parse_date_code(v);
    return p ? new Date(Date.UTC(p.y, p.m - 1, p.d)) : null;
  }
  if (typeof v === "string") {
    const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) {
      const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
      return new Date(Date.UTC(y, Number(m[1]) - 1, Number(m[2])));
    }
    const iso = v.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  }
  return null;
}

/**
 * Parses the Workday "Project Forecast" export. Layout: a date row, a header row ("Worker", then repeating
 * Forecasted Hours / Approved Time Off / Public Holidays / Available Time / Utilization blocks per week),
 * then outline-grouped rows: level 1 = worker, level 2 = project, level 3 = role (ignored).
 */
export function parseForecast(buf: ArrayBuffer | Buffer): ParsedForecast {
  const wb = XLSX.read(buf, { type: "buffer", cellStyles: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error("The workbook has no sheets");

  // Workday exports declare a bogus sheet range (A1), so recompute it from the cells
  let maxR = 0, maxC = 0;
  for (const k of Object.keys(ws)) {
    if (k.startsWith("!")) continue;
    const a = XLSX.utils.decode_cell(k);
    maxR = Math.max(maxR, a.r);
    maxC = Math.max(maxC, a.c);
  }
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } });
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: "" });
  const levels = (ws["!rows"] ?? []).map((r) => r?.level ?? 0);

  const hdr = rows.findIndex((r) => String(r[0]).trim() === "Worker" && r.some((c) => String(c).trim() === "Forecasted Hours"));
  if (hdr < 1) throw new Error("This doesn't look like a Workday Project Forecast export (header row not found)");
  if (!levels.some((l) => l === 1)) throw new Error("Row grouping (worker/project levels) is missing from this file");

  type Block = { week: string; cols: Record<string, number> };
  const blocks: Block[] = [];
  const header = rows[hdr].map((c) => String(c).trim());
  const dates = rows[hdr - 1];
  header.forEach((label, j) => {
    if (label === "Forecasted Hours") {
      const d = parseDate(dates[j]) ?? parseDate(dates[j - 1]) ?? parseDate(dates[j + 1]);
      if (!d) throw new Error(`No week date above column ${XLSX.utils.encode_col(j)}`);
      blocks.push({ week: toIso(mondayOf(d)), cols: {} });
    }
    const b = blocks[blocks.length - 1];
    if (b && label) b.cols[label] = j;
  });
  if (!blocks.length) throw new Error("No weekly 'Forecasted Hours' columns found");

  const workers: ParsedWorker[] = [];
  for (let i = hdr + 1; i < rows.length; i++) {
    const level = levels[i] ?? 0;
    const name = String(rows[i][0]).trim();
    if (level === 1 && name) {
      workers.push({
        name,
        weeks: blocks.map((b) => ({
          week: b.week,
          forecast: num(rows[i][b.cols["Forecasted Hours"]]),
          timeOff: num(rows[i][b.cols["Approved Time Off"] ?? -1]),
          holidays: num(rows[i][b.cols["Public Holidays"] ?? -1]),
          available: num(rows[i][b.cols["Available Time"] ?? -1]),
          projects: [],
        })),
      });
    } else if (level === 2 && name && name !== "(Blank)" && workers.length) {
      const w = workers[workers.length - 1];
      blocks.forEach((b, k) => {
        const hours = num(rows[i][b.cols["Forecasted Hours"]]);
        if (hours <= 0) return;
        const list = w.weeks[k].projects;
        const e = list.find((p) => p.name === name);
        if (e) e.hours += hours;
        else list.push({ name, hours });
      });
    }
  }
  if (!workers.length) throw new Error("No workers found in the file");
  return { workers, weeks: blocks.map((b) => b.week) };
}

/** Usual weekly capacity before time off, as a % of 40h, rounded to 5% (used when creating new consultants). */
export function impliedTargetPct(w: ParsedWorker): number {
  const caps = w.weeks.map((x) => x.available + x.forecast + x.timeOff + x.holidays).filter((c) => c > 0).sort((a, b) => a - b);
  if (!caps.length) return 100;
  const median = caps[Math.floor(caps.length / 2)];
  return Math.min(100, Math.max(5, Math.round(((median / WEEK_HOURS) * 100) / 5) * 5));
}

export function normName(s: string): string {
  let n = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (n.includes(",")) n = n.split(",").reverse().join(" "); // "Last, First"
  return n.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean).join(" ");
}

function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const m = a.length, n = b.length;
  if (!m || !n) return 0;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return 1 - prev[n] / Math.max(m, n);
}

export interface NameMatch {
  name: string;
  key: string;
  status: "matched" | "alias" | "ignored" | "unmatched";
  consultantId?: string;
  suggestion?: { id: string; name: string; score: number };
}

export function matchWorkers(
  names: string[],
  consultants: { id: string; name: string }[],
  aliases: Record<string, string>,
  ignored: string[],
): NameMatch[] {
  const norm = consultants.map((c) => ({ ...c, key: normName(c.name) }));
  return names.map((name) => {
    const key = normName(name);
    const exact = norm.find((c) => c.key === key);
    if (exact) return { name, key, status: "matched", consultantId: exact.id };
    const alias = aliases[key];
    if (alias && consultants.some((c) => c.id === alias)) return { name, key, status: "alias", consultantId: alias };
    if (ignored.includes(key)) return { name, key, status: "ignored" };
    const best = norm.map((c) => ({ id: c.id, name: c.name, score: similarity(key, c.key) })).sort((a, b) => b.score - a.score)[0];
    return { name, key, status: "unmatched", suggestion: best && best.score >= 0.75 ? best : undefined };
  });
}
