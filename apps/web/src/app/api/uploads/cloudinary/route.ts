import { NextResponse } from "next/server";
import { CLOUDINARY_DEFAULT_FOLDER, createSignedCloudinaryUpload } from "@branchink/core";
import { getCurrentWebSession } from "@/lib/session";

export async function POST() {
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to upload images." }, { status: 401 });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const folder = process.env.CLOUDINARY_FOLDER?.trim() || CLOUDINARY_DEFAULT_FOLDER;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: "Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to .env." },
      { status: 503 }
    );
  }

  const signed = await createSignedCloudinaryUpload({
    cloudName,
    apiKey,
    apiSecret,
    folder,
  });

  return NextResponse.json(signed);
}
