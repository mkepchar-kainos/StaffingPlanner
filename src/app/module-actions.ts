"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { isModule, MODULE_COOKIE } from "@/lib/modules";

export async function setModule(id: string) {
  if (!isModule(id)) return;
  (await cookies()).set(MODULE_COOKIE, id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}
