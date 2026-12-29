import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

const HANDLE_CHECK_POLICY = { name: "handle_check", limit: 60, windowMs: 60_000, edgeBucket: "api" as const };
const HANDLE_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const RESERVED_HANDLES = new Set(["admin", "api", "auth", "settings", "search", "write", "notifications", "support", "help"]);

export async function GET(request: NextRequest) {
  const limited = await enforceWebRateLimit(request, HANDLE_CHECK_POLICY);
  if (limited) return limited;

  const raw = (request.nextUrl.searchParams.get("handle") ?? "").trim().toLowerCase();
  if (raw.length < 2) {
    return NextResponse.json({ available: false, reason: "Use at least 2 characters." });
  }
  if (raw.length > 30) {
    return NextResponse.json({ available: false, reason: "Use 30 characters or fewer." });
  }
  if (!HANDLE_RE.test(raw)) {
    return NextResponse.json({
      available: false,
      reason: "Use lowercase letters, numbers, and single hyphens only.",
    });
  }
  if (RESERVED_HANDLES.has(raw)) {
    return NextResponse.json({ available: false, reason: `@${raw} is reserved.` });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ available: true });
  }

  const session = await getCurrentWebSession();
  if (session?.handle?.toLowerCase() === raw) {
    return NextResponse.json({ available: true, isCurrent: true });
  }

  const db = getDb();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.handle, raw))
    .limit(1);

  if (existing && existing.id !== session?.sub) {
    return NextResponse.json({ available: false, reason: `@${raw} is already taken.` });
  }

  return NextResponse.json(
    { available: true },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
