import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  constantTimeEqual,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  slugifyTitle,
} from "../src/crypto.ts";
import { computeLineDiff } from "../src/diff.ts";
import { escapeHtml, parseMarkdownBlocks, renderSafeMarkdownHtml } from "../src/markdown.ts";
import { passwordSchema, registerSchema } from "../src/validation.ts";
import {
  createSignedCloudinaryUpload,
  extractCloudinaryPublicId,
  isValidCloudinaryImageUrl,
} from "../src/cloudinary.ts";
import { getAppLimits } from "../src/config.ts";

describe("crypto security helpers", () => {
  it("hashes and verifies passwords with salted PBKDF2-SHA256", async () => {
    const hash = await hashPassword("super-secret-8+");
    assert.ok(hash.startsWith("pbkdf2$100000$"));
    assert.equal(await verifyPassword("super-secret-8+", hash), true);
    assert.equal(await verifyPassword("wrong-password", hash), false);
  });

  it("compares strings in constant time", async () => {
    assert.equal(await constantTimeEqual("abc123", "abc123"), true);
    assert.equal(await constantTimeEqual("abc123", "abc124"), false);
    assert.equal(await constantTimeEqual("short", "much-longer-value"), false);
  });

  it("signs and verifies HMAC session tokens and rejects tampering", async () => {
    const secret = "unit-test-secret-must-be-at-least-16-chars";
    const token = await signSessionToken(
      { sub: "user-1", role: "author", email: "dev@bmrauf.me", handle: "dev", exp: Date.now() + 60_000 },
      secret
    );
    const verified = await verifySessionToken(token, secret);
    assert.equal(verified?.sub, "user-1");
    assert.equal(await verifySessionToken(`${token}x`, secret), null);
    assert.equal(await verifySessionToken(token, "different-secret-value-123"), null);
  });

  it("slugifies titles safely", () => {
    assert.equal(slugifyTitle("Hello, Living Posts! (2026)"), "hello-living-posts-2026");
  });
});

describe("markdown XSS safety", () => {
  it("escapes raw HTML script tags and blocks javascript: links", () => {
    const evil = '<script>alert(1)</script>\n\n[click](javascript:alert(2))';
    const html = renderSafeMarkdownHtml(evil);
    assert.ok(!html.includes("<script>"));
    assert.ok(html.includes("&lt;script&gt;"));
    assert.ok(!html.includes("javascript:"));
    assert.equal(escapeHtml('"<&>'), "&quot;&lt;&amp;&gt;");
  });

  it("assigns deterministic block IDs for inline patch anchoring", () => {
    const blocks = parseMarkdownBlocks("# Title\n\nParagraph one.\n\nParagraph two.");
    assert.equal(blocks.length, 3);
    assert.equal(blocks[0]?.id, "b-1");
    assert.equal(blocks[1]?.id, "b-2");
    assert.equal(blocks[2]?.id, "b-3");
  });

  it("renders GitHub-style linked SVG badges and sanitizes raw img tags", () => {
    const html = renderSafeMarkdownHtml(
      '[![GH](https://img.shields.io/badge/GitHub-Profile-0f766e?style=flat)](https://github.com/mebmrauf)\n\n<img src="https://img.shields.io/badge/TS-5.x-3178c6" alt="TS" width="80" onerror="alert(1)" />\n\n<svg><script>alert(1)</script></svg>'
    );
    assert.ok(html.includes('class="bk-badge-link"'));
    assert.ok(html.includes('class="bk-badge-img"'));
    assert.ok(html.includes('width="80"'));
    assert.ok(!html.includes("onerror="));
    assert.ok(html.includes("&lt;svg&gt;"));
    assert.ok(!html.includes("<script>alert(1)</script>"));
  });
});

describe("diff engine", () => {
  it("computes added and removed lines accurately", () => {
    const result = computeLineDiff("line 1\nold line\nline 3", "line 1\nnew line\nline 3");
    assert.equal(result.added, 1);
    assert.equal(result.removed, 1);
  });
});

describe("validation schemas", () => {
  it("enforces minimum 8-character passwords", () => {
    assert.equal(passwordSchema.safeParse("1234567").success, false);
    assert.equal(passwordSchema.safeParse("12345678").success, true);
    assert.equal(
      registerSchema.safeParse({
        name: "B M Rauf",
        handle: "bmrauf",
        email: "dev@bmrauf.me",
        password: "strongpassword1",
      }).success,
      true
    );
  });
});

describe("cloudinary signed uploads", () => {
  it("locks uploads to branchink folder, blocks SVG, and produces deterministic SHA-1 signatures", async () => {
    const signed = await createSignedCloudinaryUpload(
      { cloudName: "demo-cloud", apiKey: "12345", apiSecret: "secret-key", folder: "branchink" },
      1700000000
    );
    assert.equal(signed.folder, "branchink");
    assert.ok(!signed.allowedFormats.includes("svg"));
    assert.equal(signed.signature.length, 40);
    assert.equal(signed.uploadUrl, "https://api.cloudinary.com/v1_1/demo-cloud/image/upload");
  });

  it("validates Cloudinary image URLs strictly", () => {
    assert.equal(
      isValidCloudinaryImageUrl("https://res.cloudinary.com/demo-cloud/image/upload/v1/branchink/pic.webp", "demo-cloud"),
      true
    );
    assert.equal(
      isValidCloudinaryImageUrl("https://evil.example/payload.svg", "demo-cloud"),
      false
    );
    assert.equal(
      isValidCloudinaryImageUrl("http://res.cloudinary.com/demo-cloud/image/upload/v1/branchink/pic.png", "demo-cloud"),
      false
    );
  });

  it("extracts public_id strictly within branchink folder for safe deletion", () => {
    assert.equal(
      extractCloudinaryPublicId(
        "https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/branchink/avatar_123.webp",
        "demo-cloud",
        "branchink"
      ),
      "branchink/avatar_123"
    );
    assert.equal(
      extractCloudinaryPublicId(
        "https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/other-project/avatar.webp",
        "demo-cloud",
        "branchink"
      ),
      null
    );
    assert.equal(
      extractCloudinaryPublicId(
        "https://res.cloudinary.com/other-cloud/image/upload/v1/branchink/avatar.webp",
        "demo-cloud",
        "branchink"
      ),
      null
    );
  });
});

describe("centralized app limits", () => {
  it("defines bounded defaults for topics, feeds, and discussions", () => {
    const limits = getAppLimits();
    assert.equal(limits.homeTopics, 8);
    assert.equal(limits.searchTopics, 12);
    assert.equal(limits.searchResults, 20);
    assert.ok(limits.maxCommentDepth <= 6);
  });
});
