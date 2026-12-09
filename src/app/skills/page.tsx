import { getModule } from "@/lib/module-server";
import Link from "next/link";
import { byName, getData } from "@/lib/store";
import { addSkill, deleteSkill } from "@/app/actions";
import { ErrorBanner, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function SkillsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const d = getData(await getModule());
  const skills = [...d.skills].sort(byName).map((s) => {
    const people = d.consultants.filter((c) => c.skillIds.includes(s.id)).sort(byName);
    return { ...s, people, projects: d.projects.filter((p) => p.skillIds.includes(s.id)).length };
  });
  return (
    <>
      <PageHeader title="Skills" />
      <ErrorBanner error={error} />
      <form action={addSkill} className="card mb-5 flex max-w-xl items-end gap-3">
        <div className="flex-1"><label className="label">New skill</label><input name="name" required className="input" placeholder="e.g. Core Connector" /></div>
        <button className="btn">Add</button>
      </form>
      <div className="card max-w-3xl p-0">
        <ul>
          {skills.map((s) => (
            <li key={s.id} className="flex items-start justify-between gap-4 border-t border-slate-100 px-4 py-3 first:border-t-0 dark:border-slate-800">
              <div>
                <span className="font-medium">{s.name}</span> <span className="text-xs text-slate-500">{s.people.length} consultants · {s.projects} projects</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {s.people.length === 0 ? <span className="text-xs text-slate-400">No consultants</span> : s.people.map((c) => (
                    <Link key={c.id} href={`/consultants/${c.id}`} className={`chip ${c.active ? "" : "opacity-50"}`} title={c.active ? undefined : "Inactive"}>{c.name}</Link>
                  ))}
                </div>
              </div>
              <form action={deleteSkill}><input type="hidden" name="id" value={s.id} /><button className="btn-danger">Delete</button></form>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
