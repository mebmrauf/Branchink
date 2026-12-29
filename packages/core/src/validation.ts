import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long.")
  .max(128, "Password must be 128 characters or fewer.");

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Handle must be at least 3 characters.")
  .max(30, "Handle must be 30 characters or fewer.")
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "Use lowercase letters, numbers, and hyphens only.");

export const botGuardSchema = {
  turnstileToken: z.string().max(2048).optional(),
  website: z.string().max(200).optional(),
  formLoadedAt: z.number().finite().optional(),
};

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name is too short.").max(80),
  handle: handleSchema,
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  password: passwordSchema,
  ...botGuardSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  password: z.string().min(1, "Password is required.").max(128),
  ...botGuardSchema,
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  ...botGuardSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Invalid reset link.").max(256),
  password: passwordSchema,
  ...botGuardSchema,
});

export const postVisibilitySchema = z.enum(["public", "followers", "private"]);

export const createPostSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(140),
  summary: z.string().trim().min(10, "Add a concise summary (at least 10 characters).").max(280),
  contentMd: z.string().trim().min(30, "Write at least 30 characters before publishing.").max(100_000),
  visibility: postVisibilitySchema.default("public"),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(28)).max(5).default([]),
  freshnessStack: z.array(z.string().trim().min(1).max(40)).max(6).default([]),
  writingSessions: z.number().int().min(1).max(500).default(1),
  writingMinutes: z.number().int().min(1).max(10_000).default(1),
  snapshotCount: z.number().int().min(1).max(500).default(1),
});

export const newEditionSchema = z.object({
  title: z.string().trim().min(3).max(140),
  summary: z.string().trim().min(10).max(280),
  contentMd: z.string().trim().min(30).max(100_000),
  changeNote: z.string().trim().min(5, "Explain what changed and why.").max(240),
  isMistakeCorrection: z.boolean().default(false),
  visibility: postVisibilitySchema.optional(),
});

export const patchTypeSchema = z.enum(["correction", "update", "addition", "source", "counterpoint"]);

export const createPatchSchema = z.object({
  baseRevisionId: z.string().min(1),
  patchType: patchTypeSchema,
  anchorBlockId: z.string().trim().min(1).max(64),
  originalExcerpt: z.string().trim().min(1).max(4_000),
  proposedExcerpt: z.string().trim().min(1).max(4_000),
  rationale: z.string().trim().min(5, "Share why this patch improves the post.").max(600),
});

export const reviewPatchSchema = z.object({
  patchId: z.string().min(1),
  decision: z.enum(["accept", "reject"]),
  reviewNote: z.string().trim().max(400).default(""),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(128),
});

export const replyTypeSchema = z.enum(["general", "question", "experience", "counterpoint"]);

export const createCommentSchema = z.object({
  bodyMd: z.string().trim().min(2, "Comment is too short.").max(2_000),
  parentCommentId: z.string().min(1).nullable().optional(),
  replyType: replyTypeSchema.default("general"),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name is too short.").max(80),
  handle: handleSchema.optional(),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254).optional(),
  bio: z.string().trim().max(320, "Bio must be 320 characters or fewer.").default(""),
  imageKey: z.string().url().max(500).nullable().optional(),
});

export const deleteAccountSchema = z.object({
  password: z.string().max(128).optional(),
  confirmation: z.literal("DELETE", { message: "Type DELETE to confirm account removal." }),
});

export const setOrChangePasswordSchema = z.object({
  currentPassword: z.string().max(128).optional(),
  newPassword: passwordSchema,
});

export const updateProfileReadmeSchema = z.object({
  readmeMd: z.string().max(15_000, "Profile README must be 15,000 characters or fewer."),
});
