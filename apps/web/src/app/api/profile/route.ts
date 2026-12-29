import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { isValidCloudinaryImageUrl, updateProfileSchema } from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { getCurrentWebSession } from "@/lib/session";

export async function PATCH(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "DATABASE_URL is not configured yet." }, { status: 503 });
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

  let imageKey: string | null = null;
  if (parsed.data.imageKey) {
    if (!isValidCloudinaryImageUrl(parsed.data.imageKey, process.env.CLOUDINARY_CLOUD_NAME?.trim())) {
      return NextResponse.json(
        { error: "Avatar URL must be a valid HTTPS Cloudinary image." },
        { status: 400 }
      );
    }
    imageKey = parsed.data.imageKey;
  }

  const db = getDb();
  await db
    .update(users)
    .set({
      name: parsed.data.name,
      bio: parsed.data.bio,
      ...(parsed.data.imageKey !== undefined ? { imageKey } : {}),
      updatedAt: new Date(),
    })
    .where(eq(users.id, session.sub));

  return NextResponse.json({ ok: true });
}
