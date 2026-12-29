import test from "node:test";
import assert from "node:assert/strict";
import { buildVapidAuthHeader, encryptWebPushPayload } from "../src/web-push.ts";

function b64u(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64u(str: string): Uint8Array<ArrayBuffer> {
  const buf = Buffer.from(str.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const ab = new ArrayBuffer(buf.length);
  const out = new Uint8Array(ab);
  out.set(buf);
  return out;
}

async function hmac(key: Uint8Array<ArrayBuffer>, data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

test("buildVapidAuthHeader produces verifiable ES256 VAPID JWT", async () => {
  const pair = (await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"]
  )) as CryptoKeyPair;
  const rawPub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const pubKey = b64u(rawPub);
  const privKey = jwk.d!;

  const auth = await buildVapidAuthHeader(
    "https://fcm.googleapis.com/fcm/send/abc123",
    { publicKey: pubKey, privateKey: privKey, subject: "mailto:no-reply@bmrauf.me" },
    1_700_000_000
  );
  assert.ok(auth.startsWith("vapid t="));
  assert.ok(auth.endsWith(`, k=${pubKey}`));

  const jwt = auth.slice("vapid t=".length, auth.indexOf(", k="));
  const [h, p, s] = jwt.split(".");
  const signingInput = new TextEncoder().encode(`${h}.${p}`);
  const verified = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    pair.publicKey,
    fromB64u(s!),
    signingInput
  );
  assert.equal(verified, true);
  const claims = JSON.parse(Buffer.from(fromB64u(p!)).toString("utf8"));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.equal(claims.sub, "mailto:no-reply@bmrauf.me");
});

test("encryptWebPushPayload round-trips cleanly with RFC 8291 aes128gcm decryption", async () => {
  const uaKeys = (await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  )) as CryptoKeyPair;
  const uaPub = new Uint8Array(await crypto.subtle.exportKey("raw", uaKeys.publicKey));
  const authSecret = new Uint8Array(new ArrayBuffer(16));
  crypto.getRandomValues(authSecret);

  const original = JSON.stringify({
    title: "BranchInk",
    body: "@tania commented on your post",
    url: "/posts/test-slug",
  });
  const encrypted = await encryptWebPushPayload(
    { p256dh: b64u(uaPub), auth: b64u(authSecret) },
    original
  );

  // Parse RFC 8188 header
  const salt = encrypted.slice(0, 16);
  const rs = new DataView(encrypted.buffer, encrypted.byteOffset + 16, 4).getUint32(0, false);
  const idlen = encrypted[20]!;
  assert.equal(rs, 4096);
  assert.equal(idlen, 65);
  const asPub = encrypted.slice(21, 21 + idlen);
  const ciphertext = encrypted.slice(21 + idlen);

  const asPubKey = await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: asPubKey }, uaKeys.privateKey, 256)
  );
  const prkKey = await hmac(authSecret, shared);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), uaPub, asPub, Buffer.from([0x01])]);
  const ikm = await hmac(prkKey, new Uint8Array(keyInfo.buffer, keyInfo.byteOffset, keyInfo.byteLength));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, new Uint8Array(Buffer.from("Content-Encoding: aes128gcm\0\x01")))).slice(0, 16);
  const nonce = (await hmac(prk, new Uint8Array(Buffer.from("Content-Encoding: nonce\0\x01")))).slice(0, 12);

  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["decrypt"]);
  const decrypted = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, aesKey, ciphertext));
  assert.equal(decrypted[decrypted.length - 1], 0x02);
  assert.equal(Buffer.from(decrypted.slice(0, -1)).toString("utf8"), original);
});
