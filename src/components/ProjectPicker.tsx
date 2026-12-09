"use client";

import { useState } from "react";

type Opt = { id: string; label: string };

export function ProjectPicker({ options, defaultId }: { options: Opt[]; defaultId?: string }) {
  const [text, setText] = useState(options.find((o) => o.id === defaultId)?.label ?? "");
  const q = text.trim().toLowerCase();
  const match = options.find((o) => o.label.toLowerCase() === q) ?? (q ? options.filter((o) => o.label.toLowerCase().includes(q)).length === 1 ? options.find((o) => o.label.toLowerCase().includes(q)) : undefined : undefined);
  return (
    <div>
      <input type="hidden" name="project" value={match?.id ?? ""} />
      <input
        list="project-options"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Type to search or pick a project…"
        className="input"
        autoComplete="off"
        suppressHydrationWarning
      />
      <datalist id="project-options">
        {options.map((o) => <option key={o.id} value={o.label} />)}
      </datalist>
      {q && !match && <p className="mt-1 text-xs text-amber-700">No single matching project — keep typing or pick one from the list.</p>}
    </div>
  );
}
