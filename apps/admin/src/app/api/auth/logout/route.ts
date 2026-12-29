import { NextRequest, NextResponse } from "next/server";
import { verifySameOriginRequest } from "@branchink/core";
import { clearAdminSessionCookie } from "@/lib/admin-auth";

export function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, process.env.NEXT_PUBLIC_ADMIN_URL)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true });
  const cleared = clearAdminSessionCookie();
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  return response;
}
