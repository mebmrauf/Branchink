import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  buildRateLimitHeaders,
  checkEdgeAndPolicyLimit,
  getClientIp,
  sha256Hex,
  type CfRateLimiterBinding,
  type RateLimitPolicy,
} from "@branchink/core";
import { consumeDbRateLimit } from "@branchink/db";

function getEdgeLimiter(): CfRateLimiterBinding | null {
  try {
    const ctx = getCloudflareContext();
    const env = ctx.env as { ADMIN_AUTH_RL?: CfRateLimiterBinding };
    return env.ADMIN_AUTH_RL ?? null;
  } catch {
    return null;
  }
}

export async function enforceAdminRateLimit(
  request: Request,
  policy: RateLimitPolicy
): Promise<NextResponse | null> {
  const ip = getClientIp(request);
  const edgeLimiter = policy.edgeBucket === "auth" ? getEdgeLimiter() : null;

  const edgeResult = await checkEdgeAndPolicyLimit({ policy, subjectKey: ip, edgeLimiter });
  if (!edgeResult.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before trying again." },
      { status: 429, headers: { "Cache-Control": "no-store", ...buildRateLimitHeaders(edgeResult) } }
    );
  }

  const dbUrl = process.env.ADMIN_DATABASE_URL || process.env.DATABASE_URL;
  try {
    const hashedKey = (await sha256Hex(`${policy.name}:${ip}`)).slice(0, 32);
    const dbResult = await consumeDbRateLimit({
      key: `${policy.name}:${hashedKey}`,
      limit: policy.limit,
      windowMs: policy.windowMs,
      databaseUrl: dbUrl,
    });
    if (dbResult && !dbResult.ok) {
      return NextResponse.json(
        { error: "Too many requests. Please wait before trying again." },
        { status: 429, headers: { "Cache-Control": "no-store", ...buildRateLimitHeaders(dbResult) } }
      );
    }
  } catch {
    // Fail open on DB limiter transient errors since edge+isolate limiters already ran.
  }

  return null;
}
