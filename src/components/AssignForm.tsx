"use client";

import { useState } from "react";

type Props = {
  action: (fd: FormData) => void | Promise<void>;
  consultantId: string;
  projectId: string;
  from: string;
  to: string;
  returnTo: string;
  leadHours: number;
  consultantHours: number;
};

export function AssignForm({ action, consultantId, projectId, from, to, returnTo, leadHours, consultantHours }: Props) {
  const [role, setRole] = useState<"LEAD" | "CONSULTANT">("CONSULTANT");
  const [hours, setHours] = useState<string>(String(consultantHours));
  const [edited, setEdited] = useState(false);

  const changeRole = (r: "LEAD" | "CONSULTANT") => {
    setRole(r);
    if (!edited) setHours(String(r === "LEAD" ? leadHours : consultantHours));
  };

  return (
    <form action={action} className="flex items-end gap-2">
      <input type="hidden" name="consultantId" value={consultantId} />
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="from" value={from} />
      <input type="hidden" name="to" value={to} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <div>
        <label className="label">Role</label>
        <select name="role" value={role} suppressHydrationWarning onChange={(e) => changeRole(e.target.value as "LEAD" | "CONSULTANT")} className="input">
          <option value="CONSULTANT">Consultant</option>
          <option value="LEAD">Lead</option>
        </select>
      </div>
      <div>
        <label className="label">Hrs/wk</label>
        <input
          type="number"
          name="hours"
          min={0}
          max={80}
          step={0.5}
          value={hours}
          onChange={(e) => { setHours(e.target.value); setEdited(true); }}
          className="input w-20"
          suppressHydrationWarning
        />
      </div>
      <button className="btn">Assign</button>
    </form>
  );
}
