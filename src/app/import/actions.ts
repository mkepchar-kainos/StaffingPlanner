"use server";

import { revalidatePath } from "next/cache";

import { getModule } from "@/lib/module-server";
import { importCsv, type ImportKind, type ImportResult } from "@/lib/csv";

export async function runImport(_prev: ImportResult | null, fd: FormData): Promise<ImportResult> {
  const kind = fd.get("kind") as ImportKind;
  const file = fd.get("file");
  if (!["consultants", "projects", "allocations"].includes(kind)) return { ok: false, imported: 0, errors: ["Choose a data type"] };
  if (!(file instanceof File) || file.size === 0) return { ok: false, imported: 0, errors: ["Choose a CSV file"] };
  const res = await importCsv(await getModule(), kind, await file.text());
  if (res.ok) revalidatePath("/", "layout");
  return res;
}
