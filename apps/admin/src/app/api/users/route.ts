import { NextRequest, NextResponse } from "next/server";
import { desc, ilike, or } from "drizzle-orm";
import { getAppLimits, RATE_LIMIT_POLICIES } from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { getCurrentAdminSession } from "@/lib/admin-auth";
import { enforceAdminRateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const session = await getCurrentAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }
  const limited = await enforceAdminRateLimit(request, RATE_LIMIT_POLICIES.adminRead);
  if (limited) return limited;

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  if (!isDatabaseConfigured(dbUrl)) {
    return NextResponse.json({ users: [] }, { headers: { "Cache-Control": "no-store" } });
  }

  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  const limits = getAppLimits();
  const db = getDb(dbUrl);
  const where = q
    ? or(ilike(users.email, `%${q}%`), ilike(users.handle, `%${q}%`), ilike(users.name, `%${q}%`))
    : undefined;

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      handle: users.handle,
      email: users.email,
      status: users.status,
      role: users.role,
      emailVerified: users.emailVerified,
    })
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(limits.adminUserRows);

  return NextResponse.json({ users: rows }, { headers: { "Cache-Control": "no-store" } });
}
