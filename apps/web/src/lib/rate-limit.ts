import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import {
  buildRateLimitHeaders,
  checkEdgeAndPolicyLimit,
  getClientIp,
  type CfRateLimiterBinding,
  type RateLimitPolicy,
} from "@branchink/core";

function getEdgeLimiter(bucket: RateLimitPolicy["edgeBucket"]): CfRateLimiterBinding | null {
  try {
    const ctx = getCloudflareContext();
    const env = ctx.env as { WEB_AUTH_RL?: CfRateLimiterBinding; WEB_API_RL?: CfRateLimiterBinding };
    return (bucket === "auth" ? env.WEB_AUTH_RL : env.WEB_API_RL) ?? null;
  } catch {
    return null;
  }
}

export async function enforceWebRateLimit(
  request: Request,
  policy: RateLimitPolicy,
  userId?: string | null
): Promise<NextResponse | null> {
  const ip = getClientIp(request);
  const subjectKey = userId ? `${userId}:${ip}` : ip;
  const edgeLimiter = getEdgeLimiter(policy.edgeBucket);
  const result = await checkEdgeAndPolicyLimit({ policy, subjectKey, edgeLimiter });

  if (!result.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down and try again shortly." },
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
