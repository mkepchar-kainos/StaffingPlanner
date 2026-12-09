"use client";

import { useState } from "react";

type Opt = { id: string; label: string; start: string; end: string };

export function ProjectPicker({ options, defaultId }: { options: Opt[]; defaultId?: string }) {
  const [text, setText] = useState(options.find((o) => o.id === defaultId)?.label ?? "");

  const resolve = (t: string) => {
    const s = t.trim().toLowerCase();
    if (!s) return undefined;
    const hits = options.filter((o) => o.label.toLowerCase().includes(s));
    return options.find((o) => o.label.toLowerCase() === s) ?? (hits.length === 1 ? hits[0] : undefined);
  };
  const q = text.trim().toLowerCase();
  const match = resolve(text);

  // Selecting a project resets From/To to its dates so assignments run through the project end date
  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setText(e.target.value);
    const m = resolve(e.target.value);
    const form = e.target.form;
    if (m && form) {
      (form.elements.namedItem("from") as HTMLInputElement).value = m.start;
      (form.elements.namedItem("to") as HTMLInputElement).value = m.end;
    }
  };

  return (
    <div>
      <input type="hidden" name="project" value={match?.id ?? ""} />
      <input
        list="project-options"
        value={text}
        onChange={onChange}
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
