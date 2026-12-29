import { NextRequest, NextResponse } from "next/server";
import {
  buildOAuthAuthorizeUrl,
  getPublicAppUrl,
  isOAuthProvider,
  randomTokenHex,
} from "@branchink/core";

const OAUTH_STATE_COOKIE = process.env.NODE_ENV === "production" ? "__Host-bk_oauth_state" : "bk_oauth_state";

function getProviderCreds(provider: "github" | "google") {
  if (provider === "github") {
    return {
      clientId: process.env.GITHUB_CLIENT_ID?.trim() ?? "",
      clientSecret: process.env.GITHUB_CLIENT_SECRET?.trim() ?? "",
    };
  }
  return {
    clientId: process.env.GOOGLE_CLIENT_ID?.trim() ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "",
  };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const baseUrl = getPublicAppUrl() || request.nextUrl.origin;

  if (!isOAuthProvider(provider)) {
    return NextResponse.redirect(new URL("/auth?error=oauth_provider_invalid", baseUrl));
  }

  const creds = getProviderCreds(provider);
  if (!creds.clientId || !creds.clientSecret) {
    return NextResponse.redirect(new URL("/auth?error=oauth_unavailable", baseUrl));
  }

  const state = randomTokenHex(24);
  const redirectUri = `${baseUrl}/api/auth/oauth/${provider}/callback`;
  const authorizeUrl = buildOAuthAuthorizeUrl({
    provider,
    clientId: creds.clientId,
    redirectUri,
    state,
  });

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, `${provider}:${state}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return response;
}
