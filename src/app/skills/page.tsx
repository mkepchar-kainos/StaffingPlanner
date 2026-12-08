import { byName, getData } from "@/lib/store";
import { addSkill, deleteSkill } from "@/app/actions";
import { ErrorBanner, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function SkillsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const d = getData();
  const skills = [...d.skills].sort(byName).map((s) => ({
    ...s,
    _count: { consultants: d.consultants.filter((c) => c.skillIds.includes(s.id)).length, projects: d.projects.filter((p) => p.skillIds.includes(s.id)).length },
  }));
  return (
    <>
      <PageHeader title="Skills" />
      <ErrorBanner error={error} />
      <form action={addSkill} className="card mb-5 flex max-w-xl items-end gap-3">
        <div className="flex-1"><label className="label">New skill</label><input name="name" required className="input" placeholder="e.g. Core Connector" /></div>
        <button className="btn">Add</button>
      </form>
      <div className="card max-w-xl p-0">
        <ul>
          {skills.map((s) => (
            <li key={s.id} className="flex items-center justify-between border-t border-slate-100 px-4 py-2 first:border-t-0 dark:border-slate-800">
              <div><span className="font-medium">{s.name}</span> <span className="text-xs text-slate-500">{s._count.consultants} consultants · {s._count.projects} projects</span></div>
              <form action={deleteSkill}><input type="hidden" name="id" value={s.id} /><button className="btn-danger">Delete</button></form>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
