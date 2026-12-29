/**
 * Centralized application limits and URL helpers.
 * Non-secret tuning bounds live in code instead of cluttering .env.
 */

export const APP_LIMITS = {
  homeTopics: 8,
  searchTopics: 12,
  cardTags: 3,
  homePosts: 20,
  searchResults: 20,
  feedQuery: 30,
  editionsVisible: 6,
  patchesPerPost: 30,
  commentsPerPost: 50,
  forksPerPost: 20,
  maxCommentDepth: 4,
  adminAuditRows: 10,
  adminReportRows: 10,
  adminUserRows: 25,
  outdatedThreshold: 3,
  notificationsLimit: 30,
  bookmarksLimit: 20,
} as const;

export function getAppLimits() {
  return APP_LIMITS;
}

export function getPublicAppUrl(): string {
  const configured = typeof process !== "undefined" ? process.env.NEXT_PUBLIC_APP_URL?.trim() : undefined;
  return configured ? configured.replace(/\/+$/, "") : "";
}

export function getAdminAppUrl(): string {
  const configured = typeof process !== "undefined" ? process.env.NEXT_PUBLIC_ADMIN_URL?.trim() : undefined;
  return configured ? configured.replace(/\/+$/, "") : "";
}
