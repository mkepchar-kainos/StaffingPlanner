import { redirect } from "next/navigation";

export default async function MatchRedirect({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  redirect(sp.project ? `/?project=${encodeURIComponent(sp.project)}` : "/");
}
