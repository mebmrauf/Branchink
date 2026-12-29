import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildOAuthAuthorizeUrl,
  isOAuthProvider,
  isValidGitHubAvatarUrl,
  sanitizeHandleBase,
} from "../src/oauth.ts";

describe("oauth helpers", () => {
  it("allows GitHub OAuth only", () => {
    assert.equal(isOAuthProvider("github"), true);
    assert.equal(isOAuthProvider("google"), false);
    assert.equal(isOAuthProvider("twitter"), false);
  });

  it("sanitizes GitHub usernames into valid handles", () => {
    assert.equal(sanitizeHandleBase("B.M. Rauf_Dev!"), "b-m-rauf-dev");
    assert.equal(sanitizeHandleBase("ab"), "writer-ab");
  });

  it("builds GitHub authorize URL with state and redirect_uri", () => {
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
    assert.equal(gh.searchParams.get("scope"), "read:user user:email");
  });

  it("validates GitHub avatar URLs strictly", () => {
    assert.equal(
      isValidGitHubAvatarUrl("https://avatars.githubusercontent.com/u/123456?v=4"),
      true
    );
    assert.equal(
      isValidGitHubAvatarUrl("http://avatars.githubusercontent.com/u/123456?v=4"),
      false
    );
    assert.equal(isValidGitHubAvatarUrl("https://evil.example/avatar.png"), false);
  });
});
