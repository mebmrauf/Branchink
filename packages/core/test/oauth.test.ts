import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildOAuthAuthorizeUrl, isOAuthProvider, sanitizeHandleBase } from "../src/oauth.ts";

describe("oauth helpers", () => {
  it("validates supported providers", () => {
    assert.equal(isOAuthProvider("github"), true);
    assert.equal(isOAuthProvider("google"), true);
    assert.equal(isOAuthProvider("twitter"), false);
  });

  it("sanitizes provider usernames into valid handles", () => {
    assert.equal(sanitizeHandleBase("B.M. Rauf_Dev!"), "b-m-rauf-dev");
    assert.equal(sanitizeHandleBase("ab"), "writer-ab");
  });

  it("builds GitHub and Google authorize URLs with state and redirect_uri", () => {
    const gh = new URL(
      buildOAuthAuthorizeUrl({
        provider: "github",
        clientId: "gh-id",
        redirectUri: "https://branchink.bmrauf.me/api/auth/oauth/github/callback",
        state: "state-123",
      })
    );
    assert.equal(gh.hostname, "github.com");
    assert.equal(gh.searchParams.get("state"), "state-123");
    assert.equal(gh.searchParams.get("client_id"), "gh-id");

    const google = new URL(
      buildOAuthAuthorizeUrl({
        provider: "google",
        clientId: "g-id",
        redirectUri: "https://branchink.bmrauf.me/api/auth/oauth/google/callback",
        state: "state-456",
      })
    );
    assert.equal(google.hostname, "accounts.google.com");
    assert.equal(google.searchParams.get("state"), "state-456");
    assert.equal(google.searchParams.get("scope"), "openid email profile");
  });
});
