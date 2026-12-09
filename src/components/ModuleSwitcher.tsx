"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { setModule } from "@/app/module-actions";
import { MODULES, type ModuleId } from "@/lib/modules";

export function ModuleSwitcher({ current }: { current: ModuleId }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();

  function change(id: string) {
    start(async () => {
      await setModule(id);
      // Detail pages use ids that don't exist in another module, so go to the section root
      const section = pathname.split("/")[1];
      router.push(section ? `/${section}` : "/");
      router.refresh();
    });
  }

  return (
    <label className="ml-auto flex items-center gap-2 text-sm font-medium text-[#252d4f]">
      Module
      <select
        value={current}
        disabled={pending}
        onChange={(e) => change(e.target.value)}
        suppressHydrationWarning
        className="rounded border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold"
      >
        {MODULES.map((m) => (
          <option key={m.id} value={m.id}>{m.label}</option>
        ))}
      </select>
    </label>
  );
}
