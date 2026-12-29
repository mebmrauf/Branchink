/**
 * Centralized application limits and URL helpers.
 * All pagination/display bounds and app URLs live here instead of being
 * hardcoded across individual routes and components.
 */

function readPositiveInt(value: string | undefined, fallback: number, max: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

export function getAppLimits(env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {}) {
  return {
    homeTopics: readPositiveInt(env.LIMIT_HOME_TOPICS, 8, 12),
    searchTopics: readPositiveInt(env.LIMIT_SEARCH_TOPICS, 12, 24),
    cardTags: readPositiveInt(env.LIMIT_CARD_TAGS, 3, 5),
    homePosts: readPositiveInt(env.LIMIT_HOME_POSTS, 20, 50),
    searchResults: readPositiveInt(env.LIMIT_SEARCH_RESULTS, 20, 50),
    feedQuery: readPositiveInt(env.LIMIT_FEED_QUERY, 30, 100),
    editionsVisible: readPositiveInt(env.LIMIT_EDITIONS_VISIBLE, 6, 20),
    patchesPerPost: readPositiveInt(env.LIMIT_PATCHES_PER_POST, 30, 100),
    commentsPerPost: readPositiveInt(env.LIMIT_COMMENTS_PER_POST, 50, 200),
    forksPerPost: readPositiveInt(env.LIMIT_FORKS_PER_POST, 20, 100),
    maxCommentDepth: readPositiveInt(env.LIMIT_MAX_COMMENT_DEPTH, 4, 6),
    adminAuditRows: readPositiveInt(env.LIMIT_ADMIN_AUDIT_ROWS, 10, 100),
    adminReportRows: readPositiveInt(env.LIMIT_ADMIN_REPORT_ROWS, 10, 100),
  };
}

export function getPublicAppUrl(): string {
  const configured = typeof process !== "undefined" ? process.env.NEXT_PUBLIC_APP_URL?.trim() : undefined;
  return configured ? configured.replace(/\/+$/, "") : "";
}

export function getAdminAppUrl(): string {
  const configured = typeof process !== "undefined" ? process.env.NEXT_PUBLIC_ADMIN_URL?.trim() : undefined;
  return configured ? configured.replace(/\/+$/, "") : "";
}
