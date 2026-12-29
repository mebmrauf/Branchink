import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@branchink/db";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "branchink-web",
    databaseConfigured: isDatabaseConfigured(),
    timestamp: new Date().toISOString(),
  });
}
