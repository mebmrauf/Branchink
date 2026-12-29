import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export * from "./schema";
export * from "./demo-store";
export * from "./rate-limit";
export * from "./email-queue";
export * from "./maintenance";

export function isDatabaseConfigured(url = process.env.DATABASE_URL): boolean {
  return typeof url === "string" && url.startsWith("postgres");
}

/**
 * Creates a stateless Neon HTTP Drizzle client safe for both Node.js and Cloudflare Workers.
 */
export function getDb(connectionString = process.env.DATABASE_URL) {
  if (!connectionString || !connectionString.startsWith("postgres")) {
    throw new Error("DATABASE_URL is not configured.");
  }
  const sql = neon(connectionString);
  return drizzle(sql, { schema });
}

export type BranchinkDb = ReturnType<typeof getDb>;
