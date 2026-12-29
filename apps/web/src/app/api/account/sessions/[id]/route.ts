import { NextRequest, NextResponse } from "next/server";
import { getPublicAppUrl, verifySameOriginRequest } from "@branchink/core";
import { isDatabaseConfigured } from "@branchink/db";
import { clearWebSessionCookie, getCurrentWebSession, revokeWebSession } from "@/lib/session";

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
  if (!id || id.length > 128) {
    return NextResponse.json({ error: "Invalid session id." }, { status: 400 });
  }

  const ok = await revokeWebSession(id, session.sub);
  if (!ok) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  const response = NextResponse.json({ ok: true, loggedOutCurrent: session.sid === id });
  if (session.sid === id) {
    const cleared = clearWebSessionCookie();
    response.cookies.set(cleared.name, cleared.value, cleared.options);
  }
  return response;
}
