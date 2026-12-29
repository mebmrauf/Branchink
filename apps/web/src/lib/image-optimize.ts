/**
 * Browser-side image optimization and deferred Cloudinary upload helper.
 *
 * - Accepts JPG, PNG, WebP, GIF, and HEIC/HEIF (iPhone/macOS photos).
 * - Decodes HEIC/HEIF natively where supported (e.g. Safari) and lazy-loads
 *   `heic-to/next` only when native decoding fails (Chrome, Firefox, Edge).
 * - Converts JPEG, PNG, HEIC/HEIF, and oversized WebP images to WebP
 *   (preserving alpha transparency).
 * - Resizes down proportionally so images never exceed maxWidth/maxHeight
 *   (and never upscales smaller images).
 * - Steps down quality iteratively until under targetBytes when possible.
 * - Preserves GIFs untouched so animated GIFs keep animating.
 */

export interface ImageOptimizeOptions {
  maxWidth: number;
  maxHeight: number;
  quality: number;
  targetBytes: number;
  maxInputBytes: number;
  minQuality?: number;
}

export interface OptimizedImageResult {
  file: File;
  originalBytes: number;
  optimizedBytes: number;
  width: number;
  height: number;
  convertedToWebp: boolean;
  convertedFromHeic: boolean;
  wasResized: boolean;
  keptOriginal: boolean;
}

export const ACCEPTED_IMAGE_INPUT =
  "image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif";

export const POST_IMAGE_OPTIMIZE: ImageOptimizeOptions = {
  maxWidth: 1600,
  maxHeight: 1600,
  quality: 0.82,
  targetBytes: 350 * 1024,
  maxInputBytes: 20 * 1024 * 1024,
  minQuality: 0.56,
};

export const AVATAR_IMAGE_OPTIMIZE: ImageOptimizeOptions = {
  maxWidth: 512,
  maxHeight: 512,
  quality: 0.84,
  targetBytes: 120 * 1024,
  maxInputBytes: 15 * 1024 * 1024,
  minQuality: 0.58,
};

const SUPPORTED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
]);

const HEIC_MIME_TYPES = new Set([
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
]);

const HEIC_EXT_RE = /\.(heic|heif)$/i;

export function isHeicLikeFile(file: File): boolean {
  return HEIC_MIME_TYPES.has(file.type.toLowerCase()) || HEIC_EXT_RE.test(file.name);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function replaceExtension(filename: string, ext: string): string {
  const base = filename.replace(/\.[^.]+$/, "") || "image";
  return `${base}.${ext}`;
}

function computeTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number; resized: boolean } {
  if (srcWidth <= maxWidth && srcHeight <= maxHeight) {
    return { width: srcWidth, height: srcHeight, resized: false };
  }
  const scale = Math.min(maxWidth / srcWidth, maxHeight / srcHeight);
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
    resized: true,
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

type DecodedSource = {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  close: () => void;
};

async function decodeWithBrowser(file: File): Promise<DecodedSource> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      close: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image."));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

async function decodeImage(file: File, isHeic: boolean): Promise<DecodedSource> {
  try {
    return await decodeWithBrowser(file);
  } catch (nativeErr) {
    if (!isHeic) throw nativeErr;
  }

  // Lazy-load the WASM HEIC/HEIF decoder only for browsers lacking native support.
  const { heicTo } = await import("heic-to/next");
  const bitmap = await heicTo({ blob: file, type: "bitmap" });
  return {
    width: bitmap.width,
    height: bitmap.height,
    draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
    close: () => bitmap.close(),
  };
}

export async function optimizeImageForUpload(
  file: File,
  options: ImageOptimizeOptions
): Promise<OptimizedImageResult> {
  const mime = file.type.toLowerCase();
  const isHeic = isHeicLikeFile(file);

  if (!isHeic && !SUPPORTED_MIME_TYPES.has(mime)) {
    throw new Error("Please select a JPG, PNG, WebP, GIF, or HEIC/HEIF image.");
  }
  if (file.size > options.maxInputBytes) {
    throw new Error(`Source image must be ${formatBytes(options.maxInputBytes)} or smaller.`);
  }

  // Keep GIFs untouched to preserve animation frames.
  if (mime === "image/gif") {
    return {
      file,
      originalBytes: file.size,
      optimizedBytes: file.size,
      width: 0,
      height: 0,
      convertedToWebp: false,
      convertedFromHeic: false,
      wasResized: false,
      keptOriginal: true,
    };
  }

  const decoded = await decodeImage(file, isHeic);
  try {
    const { width, height, resized } = computeTargetDimensions(
      decoded.width,
      decoded.height,
      options.maxWidth,
      options.maxHeight
    );

    // Avoid pointless double-lossy re-encoding for already-small WebP images that fit bounds.
    if (mime === "image/webp" && !resized && file.size <= options.targetBytes) {
      return {
        file,
        originalBytes: file.size,
        optimizedBytes: file.size,
        width,
        height,
        convertedToWebp: false,
        convertedFromHeic: false,
        wasResized: false,
        keptOriginal: true,
      };
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Image optimization is unavailable in this browser.");
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    decoded.draw(ctx, width, height);

    const minQuality = options.minQuality ?? 0.56;
    const qualitySteps: number[] = [];
    for (let q = options.quality; q >= minQuality - 0.001; q -= 0.1) {
      qualitySteps.push(Math.max(minQuality, Number(q.toFixed(2))));
    }

    let bestBlob: Blob | null = null;
    for (const q of qualitySteps) {
      const candidate = await canvasToBlob(canvas, "image/webp", q);
      if (!candidate || candidate.type !== "image/webp") {
        // Browser does not support WebP canvas encoding; fall back to JPEG below.
        bestBlob = null;
        break;
      }
      bestBlob = candidate;
      if (candidate.size <= options.targetBytes) {
        break;
      }
    }

    let targetMime = "image/webp";
    let targetExt = "webp";

    if (!bestBlob) {
      targetMime = "image/jpeg";
      targetExt = "jpg";
      for (const q of qualitySteps) {
        const candidate = await canvasToBlob(canvas, "image/jpeg", q);
        if (!candidate) continue;
        bestBlob = candidate;
        if (candidate.size <= options.targetBytes) break;
      }
    }

    if (!bestBlob) {
      if (isHeic) {
        throw new Error("Could not convert HEIC/HEIF image in this browser.");
      }
      return {
        file,
        originalBytes: file.size,
        optimizedBytes: file.size,
        width: decoded.width,
        height: decoded.height,
        convertedToWebp: false,
        convertedFromHeic: false,
        wasResized: false,
        keptOriginal: true,
      };
    }

    // If re-encoding made an already-fitting WebP bigger, keep original.
    if (!resized && bestBlob.size >= file.size && mime === "image/webp") {
      return {
        file,
        originalBytes: file.size,
        optimizedBytes: file.size,
        width,
        height,
        convertedToWebp: false,
        convertedFromHeic: false,
        wasResized: false,
        keptOriginal: true,
      };
    }

    // For tiny JPEG files that already fit dimensions, keep the smaller original.
    if (!isHeic && !resized && bestBlob.size >= file.size && file.size <= options.targetBytes && mime === "image/jpeg") {
      return {
        file,
        originalBytes: file.size,
        optimizedBytes: file.size,
        width,
        height,
        convertedToWebp: false,
        convertedFromHeic: false,
        wasResized: false,
        keptOriginal: true,
      };
    }

    const optimizedFile = new File([bestBlob], replaceExtension(file.name, targetExt), {
      type: targetMime,
      lastModified: Date.now(),
    });

    return {
      file: optimizedFile,
      originalBytes: file.size,
      optimizedBytes: optimizedFile.size,
      width,
      height,
      convertedToWebp: targetMime === "image/webp",
      convertedFromHeic: isHeic,
      wasResized: resized,
      keptOriginal: false,
    };
  } finally {
    decoded.close();
  }
}

/**
 * Uploads a pre-optimized image directly to Cloudinary using a short-lived server signature.
 */
export async function uploadImageToCloudinary(file: File): Promise<string> {
  const sigRes = await fetch("/api/uploads/cloudinary", { method: "POST" });
  const sig = (await sigRes.json()) as {
    error?: string;
    uploadUrl?: string;
    apiKey?: string;
    timestamp?: number;
    folder?: string;
    allowedFormats?: string;
    signature?: string;
    maxBytes?: number;
  };
  if (!sigRes.ok || !sig.uploadUrl || !sig.signature) {
    throw new Error(sig.error ?? "Image upload unavailable.");
  }
  if (sig.maxBytes && file.size > sig.maxBytes) {
    throw new Error("Optimized image must be 5 MB or smaller.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", sig.apiKey ?? "");
  formData.append("timestamp", String(sig.timestamp ?? ""));
  formData.append("folder", sig.folder ?? "branchink");
  formData.append("allowed_formats", sig.allowedFormats ?? "jpg,jpeg,png,webp,gif");
  formData.append("signature", sig.signature);

  const uploadRes = await fetch(sig.uploadUrl, { method: "POST", body: formData });
  const uploadData = (await uploadRes.json()) as {
    secure_url?: string;
    error?: { message?: string };
  };
  if (!uploadRes.ok || !uploadData.secure_url) {
    throw new Error(uploadData.error?.message ?? "Image upload failed.");
  }
  return uploadData.secure_url;
}

/**
 * Formats a concise human-readable optimization summary.
 */
export function describeOptimization(result: OptimizedImageResult): string {
  const before = formatBytes(result.originalBytes);
  const after = formatBytes(result.optimizedBytes);
  if (result.keptOriginal) {
    return after;
  }
  const tag = result.convertedToWebp
    ? result.convertedFromHeic
      ? "HEIC to WebP, "
      : "WebP, "
    : "";
  if (result.optimizedBytes < result.originalBytes) {
    return `${tag}${before} to ${after}`;
  }
  return `${tag}${after}`;
}
