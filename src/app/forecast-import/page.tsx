import { getModule } from "@/lib/module-server";
import { redirect } from "next/navigation";
import { byName, getData } from "@/lib/store";
import { matchWorkers } from "@/lib/forecast";
import { cancelForecast, confirmForecast } from "@/app/forecast-actions";
import { fmtDate } from "@/lib/domain";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function ForecastImportPage() {
  const d = getData(await getModule());
  const p = d.pendingForecast;
  if (!p) redirect("/");
  const matches = matchWorkers(p.workers.map((w) => w.name), d.consultants, d.forecastAliases ?? {}, d.forecastIgnored ?? []);
  const consultants = [...d.consultants].sort(byName);
  const name = (id?: string) => d.consultants.find((c) => c.id === id)?.name ?? "?";
  const unmatched = matches.map((m, i) => ({ m, i })).filter((x) => x.m.status === "unmatched");
  const matched = matches.filter((m) => m.status === "matched" || m.status === "alias");
  const ignored = matches.filter((m) => m.status === "ignored");

  return (
    <>
      <PageHeader title="Review forecast import" />
      <div className="card mb-4 text-sm">
        <b>{p.filename}</b> · {p.workers.length} workers · weeks {fmtDate(p.weeks[0])} → {fmtDate(p.weeks[p.weeks.length - 1])} ({p.weeks.length} wks).
        <p className="mt-1 text-slate-500">Importing replaces the forecast for these weeks. Project names from the file appear on the Availability page as view-only rows. Capacity, time off and holidays come from the file.</p>
      </div>

      <form action={confirmForecast} className="space-y-4">
        {unmatched.length > 0 && (
          <div className="card">
            <h2 className="mb-1 font-semibold">Names not in the consultant database ({unmatched.length})</h2>
            <p className="mb-3 text-sm text-slate-500">Create them, map them to an existing consultant, or skip. Your choices are remembered for future imports.</p>
            <table className="w-full text-sm">
              <tbody>
                {unmatched.map(({ m, i }) => (
                  <tr key={i} className="border-t border-slate-200 dark:border-slate-700">
                    <td className="py-2 pr-3 font-medium">{m.name}</td>
                    <td className="py-2">
                      <select name={`map_${i}`} defaultValue={m.suggestion ? m.suggestion.id : "create"} className="input w-72">
                        <option value="create">Create new consultant</option>
                        <option value="skip">Skip (don&apos;t import)</option>
                        {consultants.map((c) => <option key={c.id} value={c.id}>Map to {c.name}</option>)}
                      </select>
                      {m.suggestion && <span className="ml-2 text-xs text-slate-500">closest match: {m.suggestion.name}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="card">
          <h2 className="mb-2 font-semibold">Matched to existing consultants ({matched.length})</h2>
          <p className="text-sm text-slate-600">
            {matched.map((m) => (m.name === name(m.consultantId) ? m.name : `${m.name} → ${name(m.consultantId)}`)).join(", ") || "None"}
          </p>
          {ignored.length > 0 && <p className="mt-2 text-xs text-slate-500">Previously skipped: {ignored.map((m) => m.name).join(", ")}</p>}
        </div>

        <div className="flex gap-2">
          <button className="btn">Import forecast</button>
          <button formAction={cancelForecast} className="btn-ghost">Cancel</button>
        </div>
      </form>
    </>
  );
}
