import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { adminSecurity, getDb, isDatabaseConfigured } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";

export async function GET() {
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ enabled: false, recoveryCodesRemaining: 0 });
  }

  const db = getDb(dbUrl);
  const [sec] = await db
    .select({
      totpEnabled: adminSecurity.totpEnabled,
      totpRecoveryHashes: adminSecurity.totpRecoveryHashes,
    })
    .from(adminSecurity)
    .where(eq(adminSecurity.email, session.email))
    .limit(1);

  return NextResponse.json(
    {
      enabled: Boolean(sec?.totpEnabled),
      recoveryCodesRemaining: sec?.totpRecoveryHashes?.length ?? 0,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
