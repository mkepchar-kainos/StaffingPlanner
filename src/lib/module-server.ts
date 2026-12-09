import { cookies } from "next/headers";
import { DEFAULT_MODULE, isModule, MODULE_COOKIE, type ModuleId } from "./modules";

/** The module chosen in the header selector (stored in a cookie). */
export async function getModule(): Promise<ModuleId> {
  const v = (await cookies()).get(MODULE_COOKIE)?.value;
  return isModule(v) ? v : DEFAULT_MODULE;
}
