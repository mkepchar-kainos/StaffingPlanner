import type { HoursSummary } from "@/lib/domain";

export function ErrorBanner({ error }: { error?: string }) {
  if (!error) return null;
  return <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">{error}</div>;
}

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

export function SkillPicker({ all, selected }: { all: { id: string; name: string }[]; selected: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {all.map((s) => (
        <label key={s.id} className="cursor-pointer">
          <input type="checkbox" name="skills" value={s.id} defaultChecked={selected.includes(s.id)} className="peer sr-only" />
          <span className="inline-block rounded-full border border-slate-300 px-3 py-1 text-sm peer-checked:border-indigo-600 peer-checked:bg-indigo-600 peer-checked:text-white peer-focus-visible:ring-2 dark:border-slate-600">
            {s.name}
          </span>
        </label>
      ))}
    </div>
  );
}

export function HoursMeter({ label, s }: { label: string; s: HoursSummary }) {
  const width = Math.min(100, s.pct);
  const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString();
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3 whitespace-nowrap text-sm">
        <span className="font-medium">{label}</span>
        <span className={s.over ? "font-semibold text-red-600" : s.remaining === 0 && s.total > 0 ? "font-semibold text-emerald-600" : "text-slate-500"}>
          {s.over ? `${fmt(-s.remaining)}h over` : s.total === 0 ? "no budget set" : `${fmt(s.remaining)}h remaining`}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div className={`h-full rounded-full ${s.over ? "bg-red-500" : "bg-indigo-600"}`} style={{ width: `${width}%` }} />
      </div>
      <div className="mt-1 whitespace-nowrap text-xs text-slate-500">{fmt(s.staffed)}h staffed of {fmt(s.total)}h ({s.pct}%)</div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-600">{children}</div>;
}
