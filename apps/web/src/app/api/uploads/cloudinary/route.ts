import { NextRequest, NextResponse } from "next/server";
import {
  CLOUDINARY_DEFAULT_FOLDER,
  createSignedCloudinaryUpload,
  getPublicAppUrl,
  RATE_LIMIT_POLICIES,
  verifySameOriginRequest,
} from "@branchink/core";
import { enforceWebRateLimit } from "@/lib/rate-limit";
import { getCurrentWebSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to upload images." }, { status: 401 });
  }

  const limited = await enforceWebRateLimit(request, RATE_LIMIT_POLICIES.uploadSign, session.sub);
  if (limited) return limited;

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const folder = CLOUDINARY_DEFAULT_FOLDER;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: "Image uploads are temporarily unavailable." },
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
