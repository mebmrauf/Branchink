import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildVerificationEmail, computeEmailBackoffMs } from "../src/email.ts";

describe("email outbox helpers", () => {
  it("computes increasing exponential backoff delays", () => {
    const b1 = computeEmailBackoffMs(1);
    const b2 = computeEmailBackoffMs(2);
    const b3 = computeEmailBackoffMs(3);
    const b5 = computeEmailBackoffMs(5);
    assert.ok(b1 > 0 && b2 > b1 && b3 > b2 && b5 > b3);
    assert.equal(computeEmailBackoffMs(99), b5);
  });

  it("escapes user-controlled names and URLs in HTML templates", () => {
    const msg = buildVerificationEmail({
      to: "user@example.com",
      name: '<script>alert("xss")</script>',
      verifyUrl: "https://branchink.bmrauf.me/verify-email?token=abc&x=1",
    });
    assert.ok(!msg.html.includes("<script>"));
    assert.ok(msg.html.includes("&lt;script&gt;"));
    assert.ok(msg.subject.includes("BranchInk"));
  });
});
