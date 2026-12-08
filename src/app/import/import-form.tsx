"use client";

import { useActionState } from "react";
import { runImport } from "./actions";

const KINDS = [
  ["consultants", "Consultants", "name, email, utilization_target (0-100), skills (; separated)"],
  ["projects", "Projects", "name, client, start_date, end_date, status, total_lead_hours, total_consultant_hours, skills (; separated)"],
  ["allocations", "Allocations (weekly hours)", "consultant_email, project_name, week_start (YYYY-MM-DD), hours, role (LEAD or CONSULTANT; default CONSULTANT) — import consultants and projects first"],
] as const;

export function ImportForm() {
  const [state, action, pending] = useActionState(runImport, null);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form action={action} className="card space-y-4">
        <div>
          <label className="label">Data type</label>
          <select name="kind" className="input">{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        <div><label className="label">CSV file</label><input type="file" name="file" accept=".csv,text/csv" className="input" /></div>
        <button className="btn" disabled={pending}>{pending ? "Importing…" : "Import"}</button>
        {state?.ok && <p className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">Imported {state.imported} row(s).</p>}
        {state && !state.ok && (
          <div className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            <p className="font-semibold">Nothing imported. Fix these and retry:</p>
            <ul className="list-disc pl-5">{state.errors.slice(0, 20).map((e, i) => <li key={i}>{e}</li>)}</ul>
            {state.errors.length > 20 && <p>…and {state.errors.length - 20} more</p>}
          </div>
        )}
      </form>
      <div className="card space-y-3 text-sm">
        <h2 className="font-semibold">Templates</h2>
        {KINDS.map(([v, l, d]) => (
          <div key={v}>
            <a className="font-medium text-indigo-600 underline" href={`/api/template/${v}`}>{l} template</a>
            <div className="text-slate-500">{d}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
