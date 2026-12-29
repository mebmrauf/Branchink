import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { getCurrentWebSession } from "@/lib/session";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ enabled: false, recoveryCodesRemaining: 0 });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const db = getDb();
  const [row] = await db
    .select({
      totpEnabled: users.totpEnabled,
      totpRecoveryHashes: users.totpRecoveryHashes,
    })
    .from(users)
    .where(eq(users.id, session.sub))
    .limit(1);

  return NextResponse.json(
    {
      enabled: Boolean(row?.totpEnabled),
      recoveryCodesRemaining: Array.isArray(row?.totpRecoveryHashes)
        ? row.totpRecoveryHashes.length
        : 0,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
