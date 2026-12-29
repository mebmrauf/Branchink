import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { adminPasskeys, getDb, isDatabaseConfigured } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";

export async function GET() {
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ passkeys: [] });
  }

  const db = getDb(dbUrl);
  const rows = await db
    .select({
      id: adminPasskeys.id,
      name: adminPasskeys.name,
      deviceType: adminPasskeys.deviceType,
      backedUp: adminPasskeys.backedUp,
      createdAt: adminPasskeys.createdAt,
      lastUsedAt: adminPasskeys.lastUsedAt,
    })
    .from(adminPasskeys)
    .where(eq(adminPasskeys.adminEmail, session.email))
    .orderBy(desc(adminPasskeys.createdAt))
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
