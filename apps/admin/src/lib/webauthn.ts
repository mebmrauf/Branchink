export function getAdminWebAuthnConfig(request: Request): {
  rpName: string;
  rpID: string;
  expectedOrigin: string;
} {
  const configured = process.env.NEXT_PUBLIC_ADMIN_URL?.trim().replace(/\/+$/, "");
  const origin = configured || new URL(request.url).origin;
  const hostname = new URL(origin).hostname;
  return {
    rpName: "BranchInk Admin",
    rpID: hostname,
    expectedOrigin: origin,
  };
}

export function base64UrlToBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) view[i] = binary.charCodeAt(i);
  return view;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
