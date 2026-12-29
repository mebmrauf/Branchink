import test from "node:test";
import assert from "node:assert/strict";
import {
  buildOtpauthUri,
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  hashRecoveryCode,
  parseDeviceFromUserAgent,
  verifyTotpCode,
} from "../src/totp.ts";

test("totp generates valid Base32 secret, otpauth URI, and verifies codes", async () => {
  const secret = generateTotpSecret();
  assert.match(secret, /^[A-Z2-7]{32}$/);

  const uri = buildOtpauthUri({ secret, email: "demo@example.com", issuer: "BranchInk" });
  assert.ok(uri.startsWith("otpauth://totp/BranchInk%3Ademo%40example.com?"));
  assert.ok(uri.includes(`secret=${secret}`));

  const now = 1_700_000_000_000;
  const code = await generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(await verifyTotpCode(secret, code, 1, now), true);
  assert.equal(await verifyTotpCode(secret, code, 1, now + 29_000), true);
  assert.equal(await verifyTotpCode(secret, "000000", 0, now), code === "000000");
});

test("encryptSecret and decryptSecret round-trip cleanly with AES-256-GCM", async () => {
  const master = "test-master-secret-at-least-16-chars";
  const secret = generateTotpSecret();
  const enc = await encryptSecret(secret, master);
  assert.ok(enc.startsWith("v1."));
  assert.notEqual(enc, secret);
  assert.equal(await decryptSecret(enc, master), secret);
  assert.equal(await decryptSecret(enc, "wrong-master-secret-key"), null);
});

test("recovery codes are formatted and hash deterministically", async () => {
  const codes = generateRecoveryCodes(8);
  assert.equal(codes.length, 8);
  for (const code of codes) {
    assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  }
  const h1 = await hashRecoveryCode(codes[0]!);
  const h2 = await hashRecoveryCode(codes[0]!.toLowerCase().replace("-", ""));
  assert.equal(h1, h2);
});

test("parseDeviceFromUserAgent extracts readable browser and OS", () => {
  const mac = parseDeviceFromUserAgent(
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
  );
  assert.equal(mac.deviceLabel, "Chrome 131 · Mac (macOS)");

  const iphone = parseDeviceFromUserAgent(
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Version/18.2 Mobile Safari/604.1"
  );
  assert.equal(iphone.deviceLabel, "Safari 18 · iPhone (iOS 18.2)");

  const pixel = parseDeviceFromUserAgent(
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/132.0.0.0 Mobile Safari/537.36",
    { model: '"Pixel 8 Pro"', platform: '"Android"', platformVersion: '"15.0.0"' }
  );
  assert.equal(pixel.deviceLabel, "Chrome 132 · Pixel 8 Pro (Android 15)");

  const samsung = parseDeviceFromUserAgent(
    "Mozilla/5.0 (Linux; Android 14; SM-S928B Build/UP1A.231005.007) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36"
  );
  assert.equal(samsung.deviceLabel, "Chrome 130 · SM-S928B (Android 14)");

  const win11 = parseDeviceFromUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Edg/131.0.0.0",
    { platform: '"Windows"', platformVersion: '"15.0.0"' }
  );
  assert.equal(win11.deviceLabel, "Edge 131 · Windows 11");
});
