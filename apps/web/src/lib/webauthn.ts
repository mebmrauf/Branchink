import { getPublicAppUrl } from "@branchink/core";

export function getWebAuthnConfig(request: Request): {
  rpName: string;
  rpID: string;
  expectedOrigin: string;
} {
  const configured = getPublicAppUrl();
  const origin = configured || new URL(request.url).origin;
  const hostname = new URL(origin).hostname;
  return {
    rpName: "BranchInk",
    rpID: hostname,
    expectedOrigin: origin,
  };
}
