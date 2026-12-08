import { TEMPLATES, type ImportKind } from "@/lib/csv";

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const body = TEMPLATES[name as ImportKind];
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, {
    headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="${name}-template.csv"` },
  });
}
