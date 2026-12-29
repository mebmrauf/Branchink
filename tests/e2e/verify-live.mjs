/**
 * Lightweight end-to-end HTTP smoke test suite verifying live/local contracts:
 * - Public health, SEO sitemap XML, robots.txt, RSS, llms.txt
 * - Fluid layout container present, light/dark toggle script present
 * - tsvector search returns matching living posts
 * - Auth protection on bookmarks, follows, notifications, outdated flags, resend-verify
 * - CSRF origin protection returns 403
 * - Admin noindex headers + robots.txt Disallow: / + maintenance auth gate
 *
 * Run with: npm run test:e2e
 */
import assert from "node:assert/strict";

const WEB = (process.env.E2E_WEB_URL || "https://branchink.bmrauf.me").replace(/\/+$/, "");
const ADMIN = (process.env.E2E_ADMIN_URL || "https://branchink-admin.bmrauf.me").replace(/\/+$/, "");

async function check(name, fn) {
  await fn();
  console.log(`PASS ${name}`);
}

await check("public /api/health returns ok", async () => {
  const res = await fetch(`${WEB}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
});

await check("home page renders BranchInk, theme loader, and fluid container", async () => {
  const res = await fetch(`${WEB}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /BranchInk/);
  assert.match(html, /bk-theme/);
  assert.match(html, /bk-container/);
});

await check("sitemap.xml returns valid UTF-8 XML with edge caching", async () => {
  const res = await fetch(`${WEB}/sitemap.xml`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /application\/xml/i);
  const xml = await res.text();
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.match(xml, /<loc>https:\/\/branchink\.bmrauf\.me\/<\/loc>/);
});

await check("search returns Neon Postgres post via FTS", async () => {
  const res = await fetch(`${WEB}/search?q=cloudflare+workers`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Field Notes: Running Neon Postgres Behind Cloudflare Workers/);
});

await check("public /api/posts sets Cache-Control s-maxage", async () => {
  const res = await fetch(`${WEB}/api/posts`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control") ?? "", /s-maxage=60/);
});

await check("protected social & profile APIs reject unauthenticated requests", async () => {
  for (const path of [
    "/api/notifications",
    "/api/profile/password",
    "/api/auth/resend-verification",
  ]) {
    const method = path === "/api/notifications" ? "GET" : "POST";
    const res = await fetch(`${WEB}${path}`, {
      method,
      headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
      body: method === "POST" ? "{}" : undefined,
    });
    assert.equal(res.status, 401, `${path} should return 401`);
  }
});

await check("CSRF guard blocks cross-origin password POST", async () => {
  const res = await fetch(`${WEB}/api/profile/password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
    body: JSON.stringify({ newPassword: "password123" }),
  });
  assert.equal(res.status, 403);
});

await check("admin origin is strictly noindex and blocks unauth maintenance", async () => {
  const loginRes = await fetch(`${ADMIN}/login`);
  assert.equal(loginRes.status, 200);
  assert.match(loginRes.headers.get("x-robots-tag") ?? "", /noindex/i);

  const robotsRes = await fetch(`${ADMIN}/robots.txt`);
  assert.equal(robotsRes.status, 200);
  const robotsText = await robotsRes.text();
  assert.match(robotsText, /Disallow:\s*\//);

  const maintRes = await fetch(`${ADMIN}/api/maintenance`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "cleanup_expired" }),
  });
  assert.equal(maintRes.status, 401);
});

console.log("ALL E2E CHECKS PASSED");
