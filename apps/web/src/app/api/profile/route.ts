import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  CLOUDINARY_DEFAULT_FOLDER,
  destroyCloudinaryImage,
  extractCloudinaryPublicId,
  isValidCloudinaryImageUrl,
  updateProfileSchema,
} from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { getCurrentWebSession } from "@/lib/session";

export async function PATCH(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Profile updates are temporarily unavailable." }, { status: 503 });
  }

  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile details." },
      { status: 400 }
    );
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const folder = process.env.CLOUDINARY_FOLDER?.trim() || CLOUDINARY_DEFAULT_FOLDER;

  let nextImageKey: string | null = null;
  if (parsed.data.imageKey) {
    if (!isValidCloudinaryImageUrl(parsed.data.imageKey, cloudName)) {
      return NextResponse.json(
        { error: "Avatar URL must be a valid HTTPS Cloudinary image." },
        { status: 400 }
      );
    }
    nextImageKey = parsed.data.imageKey;
  }

  const db = getDb();
  const [existingUser] = await db
    .select({ imageKey: users.imageKey })
    .from(users)
    .where(eq(users.id, session.sub))
    .limit(1);

  const previousImageKey = existingUser?.imageKey ?? null;

  // Update the database FIRST so we never delete an active image if the save fails.
  await db
    .update(users)
    .set({
      name: parsed.data.name,
      bio: parsed.data.bio,
      ...(parsed.data.imageKey !== undefined ? { imageKey: nextImageKey } : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, session.sub));

  let deletedPreviousImage = false;
  if (
    parsed.data.imageKey !== undefined &&
    previousImageKey &&
    previousImageKey !== nextImageKey &&
    cloudName &&
    apiKey &&
    apiSecret
  ) {
    const publicId = extractCloudinaryPublicId(previousImageKey, cloudName, folder);
    if (publicId) {
      const destroyResult = await destroyCloudinaryImage(
        { cloudName, apiKey, apiSecret, folder },
        publicId
      );
      deletedPreviousImage = destroyResult.ok;
      if (!destroyResult.ok) {
        console.error(
          JSON.stringify({
            message: "cloudinary cleanup failed",
            publicId,
            error: destroyResult.error,
          })
        );
      }
    }
  }

  return NextResponse.json({ ok: true, deletedPreviousImage });
}
