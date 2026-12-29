import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured, userPasskeys } from "@branchink/db";
import { getCurrentWebSession } from "@/lib/session";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ passkeys: [] });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const db = getDb();
  const rows = await db
    .select({
      id: userPasskeys.id,
      name: userPasskeys.name,
      deviceType: userPasskeys.deviceType,
      backedUp: userPasskeys.backedUp,
      createdAt: userPasskeys.createdAt,
      lastUsedAt: userPasskeys.lastUsedAt,
    })
    .from(userPasskeys)
    .where(eq(userPasskeys.userId, session.sub))
    .orderBy(desc(userPasskeys.createdAt))
    .limit(20);

  return NextResponse.json(
    {
      passkeys: rows.map((r) => ({
        id: r.id,
        name: r.name,
        deviceType: r.deviceType,
        backedUp: r.backedUp,
        createdAt: r.createdAt.toISOString(),
        lastUsedAt: r.lastUsedAt ? r.lastUsedAt.toISOString() : null,
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
