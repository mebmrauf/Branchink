import { sql } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["reader", "author", "moderator", "admin"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended", "banned"]);
export const trustTierEnum = pgEnum("trust_tier", ["new", "member", "trusted"]);
export const postStatusEnum = pgEnum("post_status", ["draft", "published", "archived", "removed"]);
export const postVisibilityEnum = pgEnum("post_visibility", ["public", "followers", "private"]);
export const patchTypeEnum = pgEnum("patch_type", ["correction", "update", "addition", "source", "counterpoint"]);
export const patchStatusEnum = pgEnum("patch_status", ["open", "accepted", "rejected", "superseded", "withdrawn"]);
export const replyTypeEnum = pgEnum("reply_type", ["question", "experience", "counterpoint", "general"]);
export const reportStatusEnum = pgEnum("report_status", ["open", "reviewing", "actioned", "dismissed"]);
export const emailOutboxStatusEnum = pgEnum("email_outbox_status", ["pending", "sent", "failed"]);

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    handle: text("handle").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    pendingEmail: text("pending_email"),
    emailVerified: boolean("email_verified").notNull().default(false),
    passwordHash: text("password_hash"),
    bio: text("bio").notNull().default(""),
    imageKey: text("image_key"),
    profileReadmeMd: text("profile_readme_md").notNull().default(""),
    profileReadmeHtml: text("profile_readme_html").notNull().default(""),
    moderationNote: text("moderation_note"),
    role: userRoleEnum("role").notNull().default("author"),
    status: userStatusEnum("status").notNull().default("active"),
    trustTier: trustTierEnum("trust_tier").notNull().default("new"),
    totpEnabled: boolean("totp_enabled").notNull().default(false),
    totpSecretEnc: text("totp_secret_enc"),
    totpRecoveryHashes: jsonb("totp_recovery_hashes").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("users_handle_uidx").on(table.handle),
    uniqueIndex("users_email_uidx").on(table.email),
  ]
);

export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    newEmail: text("new_email"),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("email_tokens_hash_uidx").on(table.tokenHash)]
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("password_reset_tokens_hash_uidx").on(table.tokenHash)]
);

export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("oauth_provider_account_uidx").on(table.provider, table.providerAccountId)]
);

export const posts = pgTable(
  "posts",
  {
    id: text("id").primaryKey(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    status: postStatusEnum("status").notNull().default("published"),
    visibility: postVisibilityEnum("visibility").notNull().default("public"),
    moderationNote: text("moderation_note"),
    currentRevisionId: text("current_revision_id"),
    editionCount: integer("edition_count").notNull().default(1),
    forkedFromPostId: text("forked_from_post_id"),
    forkedFromRevisionId: text("forked_from_revision_id"),
    rootPostId: text("root_post_id").notNull(),
    freshnessStack: jsonb("freshness_stack").$type<string[]>().notNull().default([]),
    lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }).notNull().defaultNow(),
    outdatedCount: integer("outdated_count").notNull().default(0),
    writingSessions: integer("writing_sessions").notNull().default(1),
    writingMinutes: integer("writing_minutes").notNull().default(1),
    snapshotCount: integer("snapshot_count").notNull().default(1),
    likeCount: integer("like_count").notNull().default(0),
    forkCount: integer("fork_count").notNull().default(0),
    patchCount: integer("patch_count").notNull().default(0),
    commentCount: integer("comment_count").notNull().default(0),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("posts_slug_uidx").on(table.slug),
    index("posts_feed_idx").on(table.publishedAt, table.id),
    index("posts_root_lineage_idx").on(table.rootPostId, table.createdAt),
    index("posts_author_idx").on(table.authorId, table.publishedAt),
  ]
);

/**
 * Immutable Editions table. Published revisions are NEVER overwritten in place.
 */
export const postRevisions = pgTable(
  "post_revisions",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    editionNumber: integer("edition_number").notNull(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sourcePatchId: text("source_patch_id"),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    contentMd: text("content_md").notNull(),
    renderedHtml: text("rendered_html").notNull(),
    contentSha256: text("content_sha256").notNull(),
    changeNote: text("change_note").notNull().default("Initial edition"),
    isMistakeCorrection: boolean("is_mistake_correction").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("revisions_post_edition_uidx").on(table.postId, table.editionNumber),
    index("revisions_post_created_idx").on(table.postId, table.createdAt),
    index("revisions_fts_idx").using(
      "gin",
      sql`to_tsvector('english', ${table.title} || ' ' || ${table.summary})`
    ),
  ]
);

/**
 * Community Patches (lightweight PRs for human writing).
 */
export const patches = pgTable(
  "patches",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    baseRevisionId: text("base_revision_id")
      .notNull()
      .references(() => postRevisions.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    patchType: patchTypeEnum("patch_type").notNull(),
    anchorBlockId: text("anchor_block_id").notNull(),
    originalExcerpt: text("original_excerpt").notNull(),
    proposedExcerpt: text("proposed_excerpt").notNull(),
    rationale: text("rationale").notNull(),
    status: patchStatusEnum("status").notNull().default("open"),
    reviewedBy: text("reviewed_by"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note").notNull().default(""),
    resultingRevisionId: text("resulting_revision_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("patches_post_status_idx").on(table.postId, table.status, table.createdAt)]
);

export const postCoauthors = pgTable(
  "post_coauthors",
  {
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    patchId: text("patch_id").notNull(),
    creditedAt: timestamp("credited_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.postId, table.userId] })]
);

export const tags = pgTable("tags", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const postTags = pgTable(
  "post_tags",
  {
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.postId, table.tagId] })]
);

export const comments = pgTable(
  "comments",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    parentCommentId: text("parent_comment_id"),
    depth: integer("depth").notNull().default(0),
    replyType: replyTypeEnum("reply_type").notNull().default("general"),
    bodyMd: text("body_md").notNull(),
    status: text("status").notNull().default("visible"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("comments_post_created_idx").on(table.postId, table.createdAt)]
);

export const reactions = pgTable(
  "reactions",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.postId] })]
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.postId] }),
    index("bookmarks_user_created_idx").on(table.userId, table.createdAt),
  ]
);

export const follows = pgTable(
  "follows",
  {
    followerId: text("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: text("following_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.followerId, table.followingId] }),
    index("follows_following_idx").on(table.followingId),
  ]
);

export const outdatedReports = pgTable(
  "outdated_reports",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    revisionId: text("revision_id")
      .notNull()
      .references(() => postRevisions.id, { onDelete: "cascade" }),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.revisionId] }),
    index("outdated_reports_post_idx").on(table.postId),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: text("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    entitySlug: text("entity_slug"),
    message: text("message").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notifications_user_created_idx").on(table.userId, table.createdAt)]
);

export const reports = pgTable(
  "reports",
  {
    id: text("id").primaryKey(),
    reporterId: text("reporter_id").references(() => users.id, { onDelete: "set null" }),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    reason: text("reason").notNull(),
    details: text("details").notNull().default(""),
    status: reportStatusEnum("status").notNull().default("open"),
    assignedTo: text("assigned_to"),
    resolutionNote: text("resolution_note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [index("reports_status_created_idx").on(table.status, table.createdAt)]
);

/**
 * Append-only immutable audit log for security and admin moderation events.
 */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    actorId: text("actor_id").notNull(),
    actorEmail: text("actor_email").notNull(),
    surface: text("surface").notNull(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    reason: text("reason").notNull().default(""),
    ipHash: text("ip_hash").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_logs_created_idx").on(table.createdAt)]
);

/**
 * Global atomic rate-limit counters shared across all Cloudflare PoPs/isolates.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(1),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("rate_limits_reset_at_idx").on(table.resetAt)]
);

/**
 * Durable transactional email outbox with retry scheduling and status tracking.
 * Ensures verification and reset emails are never silently dropped on provider 429/5xx.
 */
export const emailOutbox = pgTable(
  "email_outbox",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull(),
    html: text("html").notNull(),
    status: emailOutboxStatusEnum("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    nextRetryAt: timestamp("next_retry_at", { withTimezone: true }).notNull().defaultNow(),
    lastError: text("last_error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("email_outbox_status_retry_idx").on(table.status, table.nextRetryAt)]
);

/**
 * Active signed-in devices/sessions for per-device visibility and remote logout.
 */
export const userSessions = pgTable(
  "user_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    deviceLabel: text("device_label").notNull(),
    browser: text("browser").notNull(),
    os: text("os").notNull(),
    ipHash: text("ip_hash").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [index("user_sessions_user_active_idx").on(table.userId, table.revokedAt, table.expiresAt)]
);

/**
 * WebAuthn / Passkey credentials (Face ID, Touch ID, Windows Hello, security keys).
 */
export const userPasskeys = pgTable(
  "user_passkeys",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    publicKey: text("public_key").notNull(),
    counter: integer("counter").notNull().default(0),
    deviceType: text("device_type"),
    backedUp: boolean("backed_up").notNull().default(false),
    transports: jsonb("transports").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (table) => [index("user_passkeys_user_idx").on(table.userId, table.createdAt)]
);

/**
 * Browser Web Push notification subscriptions (VAPID).
 */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    deviceLabel: text("device_label").notNull().default("Browser"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("push_subscriptions_endpoint_uidx").on(table.endpoint),
    index("push_subscriptions_user_idx").on(table.userId),
  ]
);

/**
 * Isolated TOTP 2FA state for the separate admin console (never linked to public users).
 */
export const adminSecurity = pgTable("admin_security", {
  email: text("email").primaryKey(),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  totpSecretEnc: text("totp_secret_enc"),
  totpRecoveryHashes: jsonb("totp_recovery_hashes").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Isolated WebAuthn / Passkey credentials for the admin console.
 */
export const adminPasskeys = pgTable(
  "admin_passkeys",
  {
    id: text("id").primaryKey(),
    adminEmail: text("admin_email").notNull(),
    name: text("name").notNull(),
    publicKey: text("public_key").notNull(),
    counter: integer("counter").notNull().default(0),
    deviceType: text("device_type"),
    backedUp: boolean("backed_up").notNull().default(false),
    transports: jsonb("transports").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (table) => [index("admin_passkeys_email_idx").on(table.adminEmail, table.createdAt)]
);
