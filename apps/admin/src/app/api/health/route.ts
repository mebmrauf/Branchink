import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@branchink/db";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "branchink-admin",
    databaseConfigured: isDatabaseConfigured(process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL),
    timestamp: new Date().toISOString(),
  });
}
