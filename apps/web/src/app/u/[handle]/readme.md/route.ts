import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ handle: string }> }
) {
  const { handle } = await context.params;
  if (!isDatabaseConfigured()) {
    return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }

  const db = getDb();
  const [row] = await db
    .select({ readmeMd: users.profileReadmeMd })
    .from(users)
    .where(eq(users.handle, handle.trim().toLowerCase()))
    .limit(1);

  if (!row || !row.readmeMd.trim()) {
    return new Response("README.md not found\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return new Response(`${row.readmeMd.trim()}\n`, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
