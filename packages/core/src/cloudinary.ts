/**
 * Zero-dependency Cloudinary signed upload helper using Web Crypto SHA-1.
 * Works identically in Node.js 20+ and Cloudflare Workers.
 *
 * Security invariants:
 * - Folder is locked server-side to `branchink` (never accepted from client input).
 * - Only raster image formats are allowed (SVG is excluded to prevent stored XSS).
 * - Clients receive a short-lived signature to upload directly to Cloudinary,
 *   keeping Worker RAM and CPU usage near zero.
 */

export const CLOUDINARY_DEFAULT_FOLDER = "branchink";
export const CLOUDINARY_ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp", "gif"] as const;
export const CLOUDINARY_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

const encoder = new TextEncoder();

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

export interface SignedCloudinaryUpload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  signature: string;
  uploadUrl: string;
  maxBytes: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): Promise<string> {
  const sorted = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");

  const digest = await crypto.subtle.digest("SHA-1", encoder.encode(`${sorted}${apiSecret}`));
  return bytesToHex(new Uint8Array(digest));
}

export async function createSignedCloudinaryUpload(
  config: CloudinaryConfig,
  nowSeconds = Math.floor(Date.now() / 1000)
): Promise<SignedCloudinaryUpload> {
  const folder = config.folder || CLOUDINARY_DEFAULT_FOLDER;
  const allowedFormats = CLOUDINARY_ALLOWED_FORMATS.join(",");

  const signature = await signCloudinaryParams(
    {
      allowed_formats: allowedFormats,
      folder,
      timestamp: nowSeconds,
    },
    config.apiSecret
  );

  return {
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    timestamp: nowSeconds,
    folder,
    allowedFormats,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
    maxBytes: CLOUDINARY_MAX_BYTES,
  };
}

/**
 * Ensures stored image URLs strictly belong to Cloudinary over HTTPS.
 */
export function isValidCloudinaryImageUrl(url: string, cloudName?: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    if (parsed.hostname !== "res.cloudinary.com") return false;
    if (cloudName && !parsed.pathname.startsWith(`/${cloudName}/image/upload/`)) {
      return false;
    }
    return /\.(jpg|jpeg|png|webp|gif)$/i.test(parsed.pathname) || parsed.pathname.includes("/image/upload/");
  } catch {
    return false;
  }
}
