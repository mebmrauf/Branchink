export type PatchType = "correction" | "update" | "addition" | "source" | "counterpoint";
export type PatchStatus = "open" | "accepted" | "rejected" | "superseded" | "withdrawn";
export type PostStatus = "draft" | "published" | "archived" | "removed";
export type PostVisibility = "public" | "followers" | "private";
export type ReplyType = "general" | "question" | "experience" | "counterpoint";

export interface CommentDTO {
  id: string;
  postId: string;
  parentCommentId: string | null;
  depth: number;
  replyType: ReplyType;
  bodyMd: string;
  authorHandle: string;
  authorName: string;
  authorImage: string | null;
  createdAt: string;
}

export interface NotificationDTO {
  id: string;
  type: "patch" | "patch_review" | "comment" | "fork" | "follow" | "moderation";
  actorHandle: string;
  actorName: string;
  entitySlug: string | null;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface AuthorProfileDTO {
  id: string;
  handle: string;
  name: string;
  bio: string;
  imageUrl: string | null;
  readmeMd: string;
  readmeHtml: string;
  createdAt: string;
  viewerIsFollowing?: boolean;
  stats: {
    posts: number;
    editions: number;
    coauthoredPatches: number;
    forksCreated: number;
    followers: number;
    following: number;
  };
}

export interface PostRevisionDTO {
  id: string;
  editionNumber: number;
  title: string;
  summary: string;
  contentMd: string;
  changeNote: string;
  isMistakeCorrection: boolean;
  authorHandle: string;
  authorName: string;
  contentSha256: string;
  createdAt: string;
  sourcePatchId?: string | null;
}

export interface PatchDTO {
  id: string;
  postId: string;
  baseRevisionId: string;
  patchType: PatchType;
  anchorBlockId: string;
  originalExcerpt: string;
  proposedExcerpt: string;
  rationale: string;
  status: PatchStatus;
  authorHandle: string;
  authorName: string;
  reviewNote?: string | null;
  createdAt: string;
}

export interface ForkSummaryDTO {
  slug: string;
  title: string;
  authorHandle: string;
  editionCount: number;
  updatedAt: string;
}

export interface LivingPostDTO {
  id: string;
  slug: string;
  status: PostStatus;
  visibility?: PostVisibility;
  moderationNote?: string | null;
  authorHandle: string;
  authorName: string;
  authorImageUrl?: string | null;
  editionCount: number;
  currentRevisionId: string;
  tags: string[];
  freshnessStack: string[];
  lastVerifiedAt: string;
  writingTrail: {
    sessions: number;
    minutes: number;
    snapshots: number;
  };
  coauthors: Array<{ handle: string; name: string }>;
  forkedFrom?: { slug: string; title: string; authorHandle: string; editionNumber: number } | null;
  forks: ForkSummaryDTO[];
  revisions: PostRevisionDTO[];
  patches: PatchDTO[];
  comments?: CommentDTO[];
  viewerHasLiked?: boolean;
  viewerHasBookmarked?: boolean;
  viewerHasFlaggedOutdated?: boolean;
  outdatedCount?: number;
  likeCount: number;
  forkCount: number;
  patchCount: number;
  commentCount: number;
  publishedAt: string;
  updatedAt: string;
  isDemo?: boolean;
}
