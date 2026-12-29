import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  buildRateLimitHeaders,
  checkEdgeAndPolicyLimit,
  getClientIp,
  type CfRateLimiterBinding,
  type RateLimitPolicy,
} from "@branchink/core";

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
  const result = await checkEdgeAndPolicyLimit({ policy, subjectKey: ip, edgeLimiter });

  if (!result.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before trying again." },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          ...buildRateLimitHeaders(result),
        },
      }
    );
  }
  return null;
}
