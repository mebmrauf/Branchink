import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildRateLimitHeaders,
  checkEdgeAndPolicyLimit,
  checkPolicyRateLimit,
  RATE_LIMIT_POLICIES,
} from "../src/rate-limit.ts";

describe("centralized rate limiter", () => {
  it("enforces policy quota and returns standard headers", () => {
    const now = 10_000_000;
    const policy = { name: "test_rl_policy", limit: 2, windowMs: 60_000, edgeBucket: "auth" as const };
    const r1 = checkPolicyRateLimit({ policy, subjectKey: "u1", now });
    assert.equal(r1.ok, true);
    assert.equal(r1.remaining, 1);

    const r2 = checkPolicyRateLimit({ policy, subjectKey: "u1", now });
    assert.equal(r2.ok, true);
    assert.equal(r2.remaining, 0);

    const r3 = checkPolicyRateLimit({ policy, subjectKey: "u1", now });
    assert.equal(r3.ok, false);
    assert.ok(r3.retryAfterSec > 0);
    const headers = buildRateLimitHeaders(r3);
    assert.equal(headers["X-RateLimit-Limit"], "2");
    assert.equal(headers["X-RateLimit-Remaining"], "0");
    assert.ok(headers["Retry-After"]);

    const rReset = checkPolicyRateLimit({ policy, subjectKey: "u1", now: now + 61_000 });
    assert.equal(rReset.ok, true);
  });

  it("blocks immediately when Cloudflare edge limiter denies", async () => {
    const denied = await checkEdgeAndPolicyLimit({
      policy: RATE_LIMIT_POLICIES.authLogin,
      subjectKey: "1.2.3.4",
      edgeLimiter: { limit: async () => ({ success: false }) },
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.retryAfterSec, 60);
  });
});
