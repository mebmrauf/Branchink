import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkRateLimit, verifyBotTrap } from "../src/bot-guard.ts";

describe("bot guard helpers", () => {
  it("blocks filled honeypot fields", () => {
    const res = verifyBotTrap({ honeypot: "https://spam.example", formLoadedAt: Date.now() - 5000 });
    assert.equal(res.ok, false);
    assert.equal(res.reason, "honeypot_filled");
  });

  it("blocks instant automated submissions", () => {
    const now = 1_000_000;
    const res = verifyBotTrap({ honeypot: "", formLoadedAt: now - 200, now });
    assert.equal(res.ok, false);
    assert.equal(res.reason, "submitted_too_fast");
  });

  it("allows normal human submissions", () => {
    const now = 1_000_000;
    const res = verifyBotTrap({ honeypot: "", formLoadedAt: now - 3_500, now });
    assert.equal(res.ok, true);
  });

  it("enforces burst rate limits per key", () => {
    const now = 5_000_000;
    assert.equal(checkRateLimit({ key: "test-ip-1", limit: 2, windowMs: 60_000, now }).ok, true);
    assert.equal(checkRateLimit({ key: "test-ip-1", limit: 2, windowMs: 60_000, now }).ok, true);
    const blocked = checkRateLimit({ key: "test-ip-1", limit: 2, windowMs: 60_000, now });
    assert.equal(blocked.ok, false);
    assert.ok(blocked.retryAfterSec > 0);
    assert.equal(checkRateLimit({ key: "test-ip-1", limit: 2, windowMs: 60_000, now: now + 61_000 }).ok, true);
  });
});
