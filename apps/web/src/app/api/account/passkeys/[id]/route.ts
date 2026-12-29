import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getPublicAppUrl, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, userPasskeys } from "@branchink/db";
import { getCurrentWebSession } from "@/lib/session";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Unavailable right now." }, { status: 503 });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const { id } = await context.params;
  if (!id || id.length > 512) {
    return NextResponse.json({ error: "Invalid passkey id." }, { status: 400 });
  }

  const db = getDb();
  const deleted = await db
    .delete(userPasskeys)
    .where(and(eq(userPasskeys.id, decodeURIComponent(id)), eq(userPasskeys.userId, session.sub)))
    .returning({ id: userPasskeys.id });

  if (deleted.length === 0) {
    return NextResponse.json({ error: "Passkey not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
