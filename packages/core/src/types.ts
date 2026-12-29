export type PatchType = "correction" | "update" | "addition" | "source" | "counterpoint";
export type PatchStatus = "open" | "accepted" | "rejected" | "superseded" | "withdrawn";
export type PostStatus = "draft" | "published" | "archived" | "removed";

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
  authorHandle: string;
  authorName: string;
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
  likeCount: number;
  forkCount: number;
  patchCount: number;
  commentCount: number;
  publishedAt: string;
  updatedAt: string;
  isDemo?: boolean;
}
