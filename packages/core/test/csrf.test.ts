import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { verifySameOriginRequest } from "../src/headers.ts";

describe("CSRF same-origin guard", () => {
  it("allows same-origin requests", () => {
    const req = new Request("https://branchink.bmrauf.me/api/profile/password", {
      method: "POST",
      headers: {
        host: "branchink.bmrauf.me",
        origin: "https://branchink.bmrauf.me",
        "sec-fetch-site": "same-origin",
      },
    });
    assert.equal(verifySameOriginRequest(req, "https://branchink.bmrauf.me"), true);
  });

  it("blocks cross-origin Origin header", () => {
    const req = new Request("https://branchink.bmrauf.me/api/profile/password", {
      method: "POST",
      headers: {
        host: "branchink.bmrauf.me",
        origin: "https://evil.example",
      },
    });
    assert.equal(verifySameOriginRequest(req, "https://branchink.bmrauf.me"), false);
  });

  it("blocks cross-site Sec-Fetch-Site header", () => {
    const req = new Request("https://branchink.bmrauf.me/api/profile/password", {
      method: "POST",
      headers: {
        host: "branchink.bmrauf.me",
        "sec-fetch-site": "cross-site",
      },
    });
    assert.equal(verifySameOriginRequest(req, "https://branchink.bmrauf.me"), false);
  });
});
