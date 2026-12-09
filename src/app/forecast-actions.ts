"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { mutate, newId, getData, type ForecastWeek } from "@/lib/store";
import { getModule } from "@/lib/module-server";
import { impliedTargetPct, matchWorkers, normName, parseForecast } from "@/lib/forecast";

const back = (path: string, error?: string) => redirect(error ? `${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}` : path);

export async function uploadForecast(fd: FormData) {
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) back("/", "Choose a forecast .xlsx file");
  const f = file as File;
  let parsed;
  try {
    parsed = parseForecast(Buffer.from(await f.arrayBuffer()));
  } catch (e) {
    back("/", `Could not read ${f.name}: ${e instanceof Error ? e.message : "unknown error"}`);
  }
  mutate(await getModule(), (d) => {
    d.pendingForecast = { filename: f.name, uploadedAt: new Date().toISOString(), workers: parsed!.workers, weeks: parsed!.weeks };
  });
  redirect("/forecast-import");
}

export async function cancelForecast() {
  mutate(await getModule(), (d) => { delete d.pendingForecast; });
  redirect("/");
}

/** Applies the pending forecast. Form fields: map_<index> = "create" | "skip" | consultantId (only for unmatched names). */
export async function confirmForecast(fd: FormData) {
  const pending = getData(await getModule()).pendingForecast;
  if (!pending) back("/");
  const p = pending!;

  mutate(await getModule(), (d) => {
    const aliases = (d.forecastAliases ??= {});
    const ignored = (d.forecastIgnored ??= []);
    const matches = matchWorkers(p.workers.map((w) => w.name), d.consultants, aliases, ignored);
    const weekSet = new Set(p.weeks);
    d.forecasts = (d.forecasts ?? []).filter((f) => !weekSet.has(f.weekStart));
    const rows: ForecastWeek[] = [];

    p.workers.forEach((w, i) => {
      const m = matches[i];
      let id = m.consultantId;
      if (m.status === "unmatched") {
        const choice = String(fd.get(`map_${i}`) ?? "skip");
        if (choice === "create") {
          id = newId();
          d.consultants.push({ id, name: w.name, email: "", utilizationTarget: impliedTargetPct(w), active: true, skillIds: [] });
          aliases[normName(w.name)] = id;
        } else if (choice !== "skip" && d.consultants.some((c) => c.id === choice)) {
          id = choice;
          aliases[normName(w.name)] = id;
        } else if (!ignored.includes(m.key)) ignored.push(m.key);
      }
      if (!id) return;
      for (const wk of w.weeks) {
        rows.push({
          consultantId: id,
          weekStart: wk.week,
          forecast: wk.forecast,
          timeOff: wk.timeOff,
          holidays: wk.holidays,
          capacity: wk.available + wk.forecast,
          projects: wk.projects,
        });
      }
    });

    d.forecasts.push(...rows);
    d.forecastImport = {
      importedAt: new Date().toISOString(),
      filename: p.filename,
      from: p.weeks[0],
      to: p.weeks[p.weeks.length - 1],
      workers: new Set(rows.map((r) => r.consultantId)).size,
    };
    delete d.pendingForecast;
  });
  revalidatePath("/", "layout");
  redirect("/");
}
