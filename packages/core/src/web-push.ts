/**
 * Pure Web Crypto Web Push sender (RFC 8291 aes128gcm + RFC 8292 VAPID ES256).
 * Zero Node-only dependencies: runs identically on Node.js and Cloudflare Workers.
 */

export interface PushSubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url: string;
}

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

const textEncoder = new TextEncoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let total = 0;
  for (const p of parts) total += p.length;
  const buffer = new ArrayBuffer(total);
  const out = new Uint8Array(buffer);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

async function hmacSha256(keyBytes: Uint8Array<ArrayBuffer>, data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, data);
  return new Uint8Array(sig);
}

/**
 * Signs an RFC 8292 ES256 VAPID Authorization header value.
 */
export async function buildVapidAuthHeader(
  endpoint: string,
  vapid: VapidConfig,
  nowSec = Math.floor(Date.now() / 1000)
): Promise<string> {
  const aud = new URL(endpoint).origin;
  const pubRaw = base64UrlToBytes(vapid.publicKey);
  if (pubRaw.length !== 65 || pubRaw[0] !== 0x04) {
    throw new Error("VAPID_PUBLIC_KEY must be an uncompressed 65-byte P-256 point.");
  }

  const x = bytesToBase64Url(pubRaw.subarray(1, 33));
  const y = bytesToBase64Url(pubRaw.subarray(33, 65));
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x, y, d: vapid.privateKey },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  const headerB64 = bytesToBase64Url(textEncoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payloadB64 = bytesToBase64Url(
    textEncoder.encode(
      JSON.stringify({
        aud,
        exp: nowSec + 12 * 60 * 60,
        sub: vapid.subject,
      })
    )
  );
  const signingInput = textEncoder.encode(`${headerB64}.${payloadB64}`);
  const sig = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, signingInput)
  );
  const jwt = `${headerB64}.${payloadB64}.${bytesToBase64Url(sig)}`;
  return `vapid t=${jwt}, k=${vapid.publicKey}`;
}

/**
 * Encrypts a UTF-8 push payload per RFC 8291 (aes128gcm content coding).
 */
export async function encryptWebPushPayload(
  subscription: Pick<PushSubscriptionInput, "p256dh" | "auth">,
  payloadText: string
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublicBytes = base64UrlToBytes(subscription.p256dh);
  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 0x04) {
    throw new Error("Invalid subscription p256dh public key.");
  }
  const authSecret = base64UrlToBytes(subscription.auth);

  const uaPublicKey = await crypto.subtle.importKey(
    "raw",
    uaPublicBytes,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  const serverKeys = (await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  )) as CryptoKeyPair;
  const asPublicBytes = new Uint8Array(await crypto.subtle.exportKey("raw", serverKeys.publicKey));

  const sharedSecretBuffer = await crypto.subtle.deriveBits(
    { name: "ECDH", public: uaPublicKey },
    serverKeys.privateKey,
    256
  );
  const ecdhSecret = new Uint8Array(sharedSecretBuffer);

  // IKM = HKDF(salt=auth_secret, ikm=ecdh_secret, info="WebPush: info\0" || ua_public || as_public, len=32)
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concatBytes(
    textEncoder.encode("WebPush: info\0"),
    uaPublicBytes,
    asPublicBytes,
    new Uint8Array([0x01])
  );
  const ikm = await hmacSha256(prkKey, keyInfo);

  const salt = new Uint8Array(new ArrayBuffer(16));
  crypto.getRandomValues(salt);
  const prk = await hmacSha256(salt, ikm);

  const cekInfo = concatBytes(textEncoder.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([0x01]));
  const cekBytes = (await hmacSha256(prk, cekInfo)).subarray(0, 16);

  const nonceInfo = concatBytes(textEncoder.encode("Content-Encoding: nonce\0"), new Uint8Array([0x01]));
  const nonceBytes = (await hmacSha256(prk, nonceInfo)).subarray(0, 12);

  const cek = await crypto.subtle.importKey("raw", cekBytes, { name: "AES-GCM" }, false, ["encrypt"]);
  const paddedPlaintext = concatBytes(textEncoder.encode(payloadText), new Uint8Array([0x02]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonceBytes }, cek, paddedPlaintext)
  );

  // RFC 8188 header: salt (16) || rs=4096 (4 BE) || idlen=65 (1) || as_public (65)
  const rsBuffer = new ArrayBuffer(4);
  new DataView(rsBuffer).setUint32(0, 4096, false);
  const header = concatBytes(
    salt,
    new Uint8Array(rsBuffer),
    new Uint8Array([asPublicBytes.length]),
    asPublicBytes
  );
  return concatBytes(header, ciphertext);
}

/**
 * Sends a single encrypted Web Push message. Returns status & whether the subscription is expired (404/410).
 */
export async function sendWebPushNotification(
  subscription: PushSubscriptionInput,
  payload: WebPushPayload,
  vapid: VapidConfig
): Promise<{ ok: boolean; status: number; expired: boolean }> {
  if (!subscription.endpoint.startsWith("https://")) {
    return { ok: false, status: 0, expired: true };
  }
  const [authHeader, body] = await Promise.all([
    buildVapidAuthHeader(subscription.endpoint, vapid),
    encryptWebPushPayload(subscription, JSON.stringify(payload)),
  ]);

  const res = await fetch(subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
    },
    body,
  });

  return {
    ok: res.ok,
    status: res.status,
    expired: res.status === 404 || res.status === 410,
  };
}
