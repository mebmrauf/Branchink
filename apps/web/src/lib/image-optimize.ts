/**
 * Browser-side image optimization before uploading to Cloudinary.
 *
 * - Converts JPEG, PNG, and oversized WebP images to WebP (preserving alpha).
 * - Resizes down proportionally so images never exceed maxWidth/maxHeight
 *   (and never upscales smaller images).
 * - Steps down quality iteratively until under targetBytes when possible.
 * - Preserves GIFs untouched so animated GIFs keep animating.
 * - Never uploads a larger file than the original if the original already fits
 *   within dimensions and maxBytes.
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
  wasResized: boolean;
  keptOriginal: boolean;
}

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
]);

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

async function decodeImage(
  file: File
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void }> {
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

export async function optimizeImageForUpload(
  file: File,
  options: ImageOptimizeOptions
): Promise<OptimizedImageResult> {
  if (!SUPPORTED_MIME_TYPES.has(file.type)) {
    throw new Error("Please select a JPG, PNG, WebP, or GIF image.");
  }
  if (file.size > options.maxInputBytes) {
    throw new Error(`Source image must be ${formatBytes(options.maxInputBytes)} or smaller.`);
  }

  // Keep GIFs untouched to preserve animation frames.
  if (file.type === "image/gif") {
    return {
      file,
      originalBytes: file.size,
      optimizedBytes: file.size,
      width: 0,
      height: 0,
      convertedToWebp: false,
      wasResized: false,
      keptOriginal: true,
    };
  }

  const decoded = await decodeImage(file);
  try {
    const { width, height, resized } = computeTargetDimensions(
      decoded.width,
      decoded.height,
      options.maxWidth,
      options.maxHeight
    );

    // Avoid pointless double-lossy re-encoding for already-small WebP images that fit bounds.
    if (file.type === "image/webp" && !resized && file.size <= options.targetBytes) {
      return {
        file,
        originalBytes: file.size,
        optimizedBytes: file.size,
        width,
        height,
        convertedToWebp: false,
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
      return {
        file,
        originalBytes: file.size,
        optimizedBytes: file.size,
        width: decoded.width,
        height: decoded.height,
        convertedToWebp: false,
        wasResized: false,
        keptOriginal: true,
      };
    }

    // If re-encoding somehow made an already-fitting WebP bigger, keep original.
    if (!resized && bestBlob.size >= file.size && file.type === "image/webp") {
      return {
        file,
        originalBytes: file.size,
        optimizedBytes: file.size,
        width,
        height,
        convertedToWebp: false,
        wasResized: false,
        keptOriginal: true,
      };
    }

    // For tiny JPEG/PNG files that already fit dimensions, prefer smaller WebP when helpful.
    if (!resized && bestBlob.size >= file.size && file.size <= options.targetBytes && file.type !== "image/png") {
      return {
        file,
        originalBytes: file.size,
        optimizedBytes: file.size,
        width,
        height,
        convertedToWebp: false,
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
      wasResized: resized,
      keptOriginal: false,
    };
  } finally {
    decoded.close();
  }
}

/**
 * Formats a concise human-readable upload summary without technical jargon.
 */
export function describeOptimization(result: OptimizedImageResult): string {
  const before = formatBytes(result.originalBytes);
  const after = formatBytes(result.optimizedBytes);
  if (result.keptOriginal) {
    return after;
  }
  const tag = result.convertedToWebp ? "WebP, " : "";
  if (result.optimizedBytes < result.originalBytes) {
    return `${tag}${before} to ${after}`;
  }
  return `${tag}${after}`;
}
