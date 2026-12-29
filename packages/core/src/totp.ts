/**
 * Zero-dependency Web Crypto RFC 6238 TOTP (2FA), AES-256-GCM secret encryption,
 * recovery code hashing, and User-Agent device parsing.
 * Compatible with Node.js 20+ and Cloudflare Workers.
 */

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

async function sha256HexLocal(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function constantTimeEqualLocal(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(a)),
    crypto.subtle.digest("SHA-256", encoder.encode(b)),
  ]);
  const viewA = new Uint8Array(hashA);
  const viewB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < viewA.length; i++) diff |= (viewA[i] ?? 0) ^ (viewB[i] ?? 0);
  return diff === 0;
}

function toBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function fromBase32(input: string): Uint8Array {
  const clean = input.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error("Invalid Base32 character.");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function base64ToBytes(input: string): Uint8Array {
  const binary = atob(input);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function generateTotpSecret(byteLength = 20): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toBase32(bytes);
}

export function buildOtpauthUri({
  secret,
  email,
  issuer = "BranchInk",
}: {
  secret: string;
  email: string;
  issuer?: string;
}): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: "6",
    period: "30",
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

export async function generateTotpCode(
  secretBase32: string,
  timestampMs = Date.now(),
  stepSeconds = 30
): Promise<string> {
  const keyBytes = fromBase32(secretBase32);
  const keyCopy = new Uint8Array(keyBytes);
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  const counterBuf = new ArrayBuffer(8);
  const view = new DataView(counterBuf);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  view.setUint32(4, counter >>> 0, false);

  const key = await crypto.subtle.importKey(
    "raw",
    keyCopy,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  const hmac = new Uint8Array(await crypto.subtle.sign("HMAC", key, counterBuf));
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const code =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
    (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
    ((hmac[offset + 3] ?? 0) & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

export async function verifyTotpCode(
  secretBase32: string,
  candidate: string,
  windowSteps = 1,
  timestampMs = Date.now()
): Promise<boolean> {
  const normalized = candidate.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;

  let matched = false;
  for (let w = -windowSteps; w <= windowSteps; w++) {
    const expected = await generateTotpCode(secretBase32, timestampMs + w * 30_000);
    if (await constantTimeEqualLocal(normalized, expected)) {
      matched = true;
    }
  }
  return matched;
}

export function generateRecoveryCodes(count = 8): string[] {
  const codes: string[] = [];
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let i = 0; i < count; i++) {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    let raw = "";
    for (const b of bytes) raw += chars[b % chars.length];
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

export async function hashRecoveryCode(code: string): Promise<string> {
  const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return sha256HexLocal(`bk-recovery:${normalized}`);
}

async function deriveAesKey(masterSecret: string): Promise<CryptoKey> {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(`bk-totp-enc:${masterSecret}`));
  return crypto.subtle.importKey("raw", hash, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptSecret(plaintext: string, masterSecret: string): Promise<string> {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const key = await deriveAesKey(masterSecret);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  );
  return `v1.${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(cipher))}`;
}

export async function decryptSecret(stored: string, masterSecret: string): Promise<string | null> {
  try {
    const parts = stored.split(".");
    if (parts.length !== 3 || parts[0] !== "v1") return null;
    const iv = new Uint8Array(base64ToBytes(parts[1] ?? ""));
    const data = new Uint8Array(base64ToBytes(parts[2] ?? ""));
    const key = await deriveAesKey(masterSecret);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
    return decoder.decode(plain);
  } catch {
    return null;
  }
}

export interface DeviceClientHints {
  model?: string | null;
  platform?: string | null;
  platformVersion?: string | null;
}

function stripHintQuotes(val: string | null | undefined): string {
  return (val ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

export function parseDeviceFromUserAgent(
  ua: string | null,
  hints?: DeviceClientHints
): {
  browser: string;
  os: string;
  deviceLabel: string;
} {
  const raw = ua ?? "";
  let browser = "Browser";
  let browserVer = "";

  const edge = raw.match(/Edg(?:A|iOS)?\/(\d+)/i);
  const opera = raw.match(/(?:OPR|Opera)\/(\d+)/i);
  const firefox = raw.match(/(?:Firefox|FxiOS)\/(\d+)/i);
  const chrome = raw.match(/(?:Chrome|CriOS)\/(\d+)/i);
  const safariVer = raw.match(/Version\/(\d+(?:\.\d+)?)/i);

  if (edge) {
    browser = "Edge";
    browserVer = edge[1] ?? "";
  } else if (opera) {
    browser = "Opera";
    browserVer = opera[1] ?? "";
  } else if (firefox) {
    browser = "Firefox";
    browserVer = firefox[1] ?? "";
  } else if (chrome) {
    browser = "Chrome";
    browserVer = chrome[1] ?? "";
  } else if (/Safari\//i.test(raw)) {
    browser = "Safari";
    browserVer = safariVer?.[1]?.split(".")[0] ?? "";
  }

  const browserLabel = browserVer ? `${browser} ${browserVer}` : browser;
  const hintModel = stripHintQuotes(hints?.model);
  const hintPlatform = stripHintQuotes(hints?.platform);
  const hintPlatformVer = stripHintQuotes(hints?.platformVersion);

  let os = "Unknown OS";
  let deviceName = "";

  if (/iPhone/i.test(raw)) {
    os = "iPhone";
    const iosVer = raw.match(/OS (\d+)[_.](\d+)?/i);
    deviceName = iosVer ? `iPhone (iOS ${iosVer[1]}${iosVer[2] ? `.${iosVer[2]}` : ""})` : "iPhone";
  } else if (/iPad/i.test(raw)) {
    os = "iPad";
    const iosVer = raw.match(/OS (\d+)[_.](\d+)?/i);
    deviceName = iosVer ? `iPad (iPadOS ${iosVer[1]}${iosVer[2] ? `.${iosVer[2]}` : ""})` : "iPad";
  } else if (/Android/i.test(raw) || hintPlatform.toLowerCase() === "android") {
    os = "Android";
    const androidUaVer = raw.match(/Android\s+(\d+(?:\.\d+)?)/i)?.[1] ?? "";
    const androidVer = hintPlatformVer ? hintPlatformVer.split(".")[0] : androidUaVer.split(".")[0];
    // Extract hardware model from UA (ignoring Chromium's frozen "K" placeholder).
    const uaModelMatch = raw.match(/Android[^;)]*;\s*([^;)]+?)(?:\s+Build\/|[;)])/i);
    const uaModel = uaModelMatch?.[1]?.trim() ?? "";
    const cleanUaModel = uaModel && uaModel !== "K" && !/^wv$/i.test(uaModel) ? uaModel : "";
    const specificModel = hintModel || cleanUaModel;
    if (specificModel) {
      deviceName = androidVer ? `${specificModel} (Android ${androidVer})` : specificModel;
    } else {
      deviceName = androidVer ? `Android ${androidVer}` : "Android";
    }
  } else if (/CrOS/i.test(raw)) {
    os = "ChromeOS";
    deviceName = hintModel ? `${hintModel} (ChromeOS)` : "Chromebook (ChromeOS)";
  } else if (/Mac OS X|Macintosh/i.test(raw) || hintPlatform.toLowerCase() === "macos") {
    os = "macOS";
    const macHintMajor = hintPlatformVer ? Number(hintPlatformVer.split(".")[0]) : 0;
    const macUaVer = raw.match(/Mac OS X (\d+)[_.](\d+)?/i);
    const macVer = macHintMajor >= 11 ? String(macHintMajor) : macUaVer && macUaVer[1] !== "10" ? macUaVer[1] : "";
    deviceName = macVer ? `Mac (macOS ${macVer})` : "Mac (macOS)";
  } else if (/Windows NT/i.test(raw) || hintPlatform.toLowerCase() === "windows") {
    os = "Windows";
    const winMajor = hintPlatformVer ? Number(hintPlatformVer.split(".")[0]) : 0;
    const winLabel = winMajor >= 13 ? "Windows 11" : winMajor > 0 ? "Windows 10" : "Windows PC";
    deviceName = hintModel ? `${hintModel} (${winLabel})` : winLabel;
  } else if (/Linux/i.test(raw) || hintPlatform.toLowerCase() === "linux") {
    os = "Linux";
    deviceName = hintModel ? `${hintModel} (Linux)` : "Linux PC";
  }

  return {
    browser,
    os,
    deviceLabel: deviceName ? `${browserLabel} · ${deviceName}` : browserLabel,
  };
}
