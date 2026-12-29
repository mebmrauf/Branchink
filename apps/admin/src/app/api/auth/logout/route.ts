import { NextResponse } from "next/server";
import { clearAdminSessionCookie } from "@/lib/admin-auth";

export function POST() {
  const response = NextResponse.json({ ok: true });
  const cleared = clearAdminSessionCookie();
  response.cookies.set(cleared.name, cleared.value, cleared.options);
  return response;
}
