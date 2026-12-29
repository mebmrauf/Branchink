"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseMarkdownBlocks } from "@branchink/core/markdown";
import { getAppLimits, type LivingPostDTO, type PatchType } from "@branchink/core";
import { Badge, Button, Card } from "@branchink/ui";
import {
  ArrowLeftIcon,
  BookmarkIcon,
  CompareIcon,
  FlagIcon,
  GitBranchIcon,
  HeartIcon,
} from "./Icons";
import { DiffView } from "./DiffView";
import { CommentsSection } from "./CommentsSection";
import { ShareButton } from "./ShareButton";
import { VisibilitySelect } from "./VisibilitySelect";
import {
  ACCEPTED_IMAGE_INPUT,
  describeOptimization,
  optimizeImageForUpload,
  POST_IMAGE_OPTIMIZE,
  uploadImageToCloudinary,
} from "@/lib/image-optimize";

export function PostReader({
  post,
  currentUserHandle,
  isDemo,
}: {
  post: LivingPostDTO;
  currentUserHandle: string | null;
  isDemo: boolean;
}) {
  const router = useRouter();
  const latestEdition = post.revisions.at(-1)!;
  const [selectedEditionNum, setSelectedEditionNum] = useState(latestEdition.editionNumber);
  const [showDiff, setShowDiff] = useState(false);
  const [patchTargetBlock, setPatchTargetBlock] = useState<{ id: string; raw: string } | null>(null);
  const [patchType, setPatchType] = useState<PatchType>("correction");
  const [proposedExcerpt, setProposedExcerpt] = useState("");
  const [rationale, setRationale] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [liked, setLiked] = useState(Boolean(post.viewerHasLiked));
  const [bookmarked, setBookmarked] = useState(Boolean(post.viewerHasBookmarked));
  const [outdatedCount, setOutdatedCount] = useState(post.outdatedCount ?? 0);
  const [flaggedOutdated, setFlaggedOutdated] = useState(Boolean(post.viewerHasFlaggedOutdated));
  const [showAllEditions, setShowAllEditions] = useState(false);
  const [editingEdition, setEditingEdition] = useState(false);
  const [edTitle, setEdTitle] = useState(latestEdition.title);
  const [edSummary, setEdSummary] = useState(latestEdition.summary);
  const [edContent, setEdContent] = useState(latestEdition.contentMd);
  const [changeNote, setChangeNote] = useState("");
  const [isMistakeCorrection, setIsMistakeCorrection] = useState(false);
  const [edVisibility, setEdVisibility] = useState<"public" | "followers" | "private">(
    post.visibility ?? "public"
  );
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportError, setReportError] = useState<string | null>(null);
  const edPendingImagesRef = useRef<Map<string, File>>(new Map());

  useEffect(() => {
    const map = edPendingImagesRef.current;
    return () => {
      for (const blobUrl of map.keys()) {
        URL.revokeObjectURL(blobUrl);
      }
      map.clear();
    };
  }, []);

  const activeEdition = useMemo(
    () => post.revisions.find((r) => r.editionNumber === selectedEditionNum) ?? latestEdition,
    [post.revisions, selectedEditionNum, latestEdition]
  );

  const previousEdition = useMemo(() => {
    const idx = post.revisions.findIndex((r) => r.editionNumber === activeEdition.editionNumber);
    return idx > 0 ? post.revisions[idx - 1] ?? null : null;
  }, [post.revisions, activeEdition]);

  const blocks = useMemo(() => parseMarkdownBlocks(activeEdition.contentMd), [activeEdition.contentMd]);
  const isAuthor = currentUserHandle === post.authorHandle;

  async function handleLike() {
    setBusy(true);
    const res = await fetch(`/api/posts/${post.slug}/react`, { method: "POST" });
    const data = (await res.json()) as { liked?: boolean; likeCount?: number; error?: string };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Sign in to appreciate this post.");
      return;
    }
    if (typeof data.liked === "boolean") setLiked(data.liked);
    if (typeof data.likeCount === "number") setLikeCount(data.likeCount);
  }

  async function handleBookmark() {
    setBusy(true);
    const res = await fetch(`/api/posts/${post.slug}/bookmark`, { method: "POST" });
    const data = (await res.json()) as { bookmarked?: boolean; error?: string };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Sign in to bookmark this post.");
      return;
    }
    if (typeof data.bookmarked === "boolean") setBookmarked(data.bookmarked);
    setFeedback(data.bookmarked ? "Saved to your bookmarks." : "Removed from bookmarks.");
  }

  async function handleOutdatedFlag() {
    setBusy(true);
    const res = await fetch(`/api/posts/${post.slug}/outdated`, { method: "POST" });
    const data = (await res.json()) as { flagged?: boolean; outdatedCount?: number; error?: string };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Sign in to flag this Edition.");
      return;
    }
    if (typeof data.flagged === "boolean") setFlaggedOutdated(data.flagged);
    if (typeof data.outdatedCount === "number") setOutdatedCount(data.outdatedCount);
    setFeedback(data.flagged ? "Flagged current Edition as outdated." : "Removed outdated flag.");
  }

  async function handleEditionImageSelect(file: File) {
    setBusy(true);
    setFeedback("Optimizing image...");
    try {
      const optimized = await optimizeImageForUpload(file, POST_IMAGE_OPTIMIZE);
      const blobUrl = URL.createObjectURL(optimized.file);
      const alt = file.name.replace(/\.[^.]+$/, "") || "image";
      edPendingImagesRef.current.set(blobUrl, optimized.file);
      setEdContent((prev) => `${prev}\n\n![${alt}](${blobUrl})`);
      setFeedback(`Image ready (${describeOptimization(optimized)}). It will upload when you publish Edition v${post.editionCount + 1}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not process image.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishEdition(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);

    let finalEdContent = edContent;
    const referenced = Array.from(edPendingImagesRef.current.entries()).filter(([blobUrl]) =>
      finalEdContent.includes(blobUrl)
    );
    if (referenced.length > 0) {
      setFeedback(`Uploading ${referenced.length} ${referenced.length === 1 ? "image" : "images"}...`);
      try {
        for (const [blobUrl, imgFile] of referenced) {
          const secureUrl = await uploadImageToCloudinary(imgFile);
          finalEdContent = finalEdContent.split(blobUrl).join(secureUrl);
          edPendingImagesRef.current.delete(blobUrl);
          URL.revokeObjectURL(blobUrl);
        }
        setEdContent(finalEdContent);
      } catch (err) {
        setEdContent(finalEdContent);
        setBusy(false);
        setFeedback(err instanceof Error ? err.message : "Image upload failed.");
        return;
      }
    }

    const res = await fetch(`/api/posts/${post.slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: edTitle,
        summary: edSummary,
        contentMd: finalEdContent,
        changeNote,
        isMistakeCorrection,
        visibility: edVisibility,
      }),
    });
    const data = (await res.json()) as { editionNumber?: number; error?: string };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Could not publish new edition.");
      return;
    }
    setEditingEdition(false);
    setChangeNote("");
    setIsMistakeCorrection(false);
    setFeedback(`Published Edition v${data.editionNumber}.`);
    if (data.editionNumber) setSelectedEditionNum(data.editionNumber);
    router.refresh();
  }

  function handleReportPost() {
    setReportError(null);
    setReportReason("");
    setReportOpen(true);
  }

  async function submitReportPost(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = reportReason.trim();
    if (trimmed.length < 5) {
      setReportError("Please share at least 5 characters describing the issue.");
      return;
    }
    setBusy(true);
    setReportError(null);
    const res = await fetch(`/api/posts/${post.slug}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: trimmed }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    setBusy(false);
    if (!res.ok) {
      setReportError(data.error ?? "Could not submit report.");
      return;
    }
    setReportOpen(false);
    setReportReason("");
    setFeedback(data.message ?? "Report submitted.");
  }

  async function handleFork() {
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/posts/${post.slug}/fork`, { method: "POST" });
    const data = (await res.json()) as { slug?: string; error?: string };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Unable to fork post.");
      return;
    }
    if (data.slug) router.push(`/posts/${data.slug}`);
  }

  async function handlePatchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!patchTargetBlock) return;
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/posts/${post.slug}/patches`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseRevisionId: activeEdition.id,
        patchType,
        anchorBlockId: patchTargetBlock.id,
        originalExcerpt: patchTargetBlock.raw,
        proposedExcerpt,
        rationale,
      }),
    });
    const data = (await res.json()) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Could not submit patch.");
      return;
    }
    setPatchTargetBlock(null);
    setProposedExcerpt("");
    setRationale("");
    setFeedback("Patch submitted. The author can now review and merge it into the next Edition.");
    router.refresh();
  }

  async function handleReviewPatch(patchId: string, decision: "accept" | "reject") {
    setBusy(true);
    setFeedback(null);
    const res = await fetch(`/api/posts/${post.slug}/patches`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patchId, decision }),
    });
    const data = (await res.json()) as { error?: string; editionNumber?: number };
    setBusy(false);
    if (!res.ok) {
      setFeedback(data.error ?? "Review failed.");
      return;
    }
    setFeedback(decision === "accept" ? `Patch merged into Edition v${data.editionNumber}.` : "Patch rejected.");
    router.refresh();
  }

  return (
    <div className="bk-container py-[clamp(1.5rem,2.8vw,2.5rem)]">
      <Link
        href="/"
        className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#4b5563] transition-colors hover:text-[#0f766e] dark:text-[#94a3b8] dark:hover:text-[#2dd4bf]"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Back to Explore
      </Link>

      {isDemo ? (
        <div className="mt-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-2.5 text-xs text-[#b45309] dark:border-[#92400e] dark:bg-[#451a03]/40 dark:text-[#fcd34d]">
          Preview mode: showing a read-only sample post.
        </div>
      ) : null}

      {post.status === "removed" || post.moderationNote ? (
        <div className="mt-3 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 py-3 text-xs leading-relaxed text-[#9f1239] dark:border-[#9f1239] dark:bg-[#4c0519]/40 dark:text-[#fecdd3]">
          <strong>Admin feedback:</strong>{" "}
          {post.moderationNote || "This post was removed by a moderator and is currently visible only to you."}
        </div>
      ) : null}

      {outdatedCount >= getAppLimits().outdatedThreshold ? (
        <div className="mt-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-2.5 text-xs text-[#b45309] dark:border-[#92400e] dark:bg-[#451a03]/40 dark:text-[#fcd34d]">
          <strong>Outdated notice:</strong> {outdatedCount} readers flagged Edition v{post.editionCount} as possibly outdated. Check recent patches or propose an update.
        </div>
      ) : null}

      {post.forkedFrom ? (
        <div className="mt-3 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-2.5 text-xs text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#99f6e4]">
          Forked from{" "}
          <Link href={`/posts/${post.forkedFrom.slug}`} className="font-semibold underline underline-offset-2">
            @{post.forkedFrom.authorHandle}&apos;s &ldquo;{post.forkedFrom.title}&rdquo; (v{post.forkedFrom.editionNumber})
          </Link>
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:gap-12 items-start">
        {/* Main Article Column */}
        <article className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {post.visibility === "followers" ? <Badge tone="ochre">Followers only</Badge> : null}
            {post.visibility === "private" ? <Badge tone="rose">Private</Badge> : null}
            <Badge tone="pine">Edition v{activeEdition.editionNumber} of {post.editionCount}</Badge>
            {activeEdition.isMistakeCorrection ? <Badge tone="ochre">Correction logged</Badge> : null}
            {activeEdition.sourcePatchId ? <Badge tone="neutral">Community patch merged</Badge> : null}
          </div>

          <h1 className="bk-serif text-[clamp(1.75rem,3.6vw,2.55rem)] font-bold leading-[1.12] tracking-[-0.025em] text-[#111827] dark:text-[#f3f4f6]">
            {activeEdition.title}
          </h1>
          <p className="mt-3 text-base sm:text-[17px] leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            {activeEdition.summary}
          </p>

          <div className="mt-5 flex flex-col gap-3 border-y border-[#e5e7eb] py-3.5 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-[#222c38]">
            <div className="flex flex-wrap items-center gap-2 text-[#4b5563] dark:text-[#94a3b8]">
              <Link href={`/u/${post.authorHandle}`} className="font-semibold text-[#111827] hover:text-[#0f766e] dark:text-[#f3f4f6] dark:hover:text-[#2dd4bf]">
                {post.authorName}
              </Link>
              <Link href={`/u/${post.authorHandle}`} className="hover:underline">@{post.authorHandle}</Link>
              {post.coauthors.map((co) => (
                <Link key={co.handle} href={`/u/${co.handle}`}>
                  <Badge tone="pine">Co-author @{co.handle}</Badge>
                </Link>
              ))}
              <span className="font-mono text-[11px] text-[#6b7280] dark:text-[#64748b]" title="SHA-256 content fingerprint">
                sha:{activeEdition.contentSha256.slice(0, 10)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant={liked ? "primary" : "secondary"} size="sm" disabled={busy} onClick={handleLike}>
                <HeartIcon filled={liked} className="h-3.5 w-3.5" />
                {liked ? "Liked" : "Like"} ({likeCount})
              </Button>
              <Button variant={bookmarked ? "primary" : "secondary"} size="sm" disabled={busy} onClick={handleBookmark}>
                <BookmarkIcon filled={bookmarked} className="h-3.5 w-3.5" />
                {bookmarked ? "Bookmarked" : "Bookmark"}
              </Button>
              <ShareButton
                title={activeEdition.title}
                text={activeEdition.summary}
                path={`/posts/${post.slug}`}
              />
              {currentUserHandle && !isAuthor ? (
                <Button variant="ghost" size="sm" disabled={busy} onClick={handleOutdatedFlag}>
                  <FlagIcon className="h-3.5 w-3.5" />
                  {flaggedOutdated ? "Flagged" : "Flag outdated"}
                </Button>
              ) : null}
              {isAuthor ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setEdTitle(latestEdition.title);
                    setEdSummary(latestEdition.summary);
                    setEdContent(latestEdition.contentMd);
                    setEditingEdition((v) => !v);
                  }}
                >
                  {editingEdition ? "Cancel edit" : `New Edition (v${post.editionCount + 1})`}
                </Button>
              ) : null}
              {previousEdition ? (
                <Button variant="secondary" size="sm" onClick={() => setShowDiff((v) => !v)}>
                  <CompareIcon className="h-3.5 w-3.5" />
                  {showDiff ? "Read Edition" : `Diff v${previousEdition.editionNumber} → v${activeEdition.editionNumber}`}
                </Button>
              ) : null}
              <a
                href={`/posts/${post.slug}/md?v=${activeEdition.editionNumber}`}
                className="inline-flex min-h-[38px] items-center rounded-xl border border-[#e2e5ea] bg-white px-3 font-mono text-[11px] font-semibold text-[#4b5563] transition-colors hover:bg-[#f3f4f6] sm:min-h-[34px] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#cbd5e1] dark:hover:bg-[#1e2936]"
              >
                .md
              </a>
              <Button variant="primary" size="sm" disabled={busy} onClick={handleFork}>
                <GitBranchIcon className="h-3.5 w-3.5" />
                Fork ({post.forkCount})
              </Button>
              {currentUserHandle && !isAuthor ? (
                <Button variant="ghost" size="sm" disabled={busy} onClick={handleReportPost}>
                  Report
                </Button>
              ) : null}
            </div>
          </div>

          {activeEdition.editionNumber > 1 ? (
            <div className="mt-4 rounded-xl border border-[#e5e7eb] bg-[#f8f9f7] px-4 py-2.5 text-xs leading-relaxed text-[#4b5563] dark:border-[#222c38] dark:bg-[#121820] dark:text-[#cbd5e1]">
              <strong className="text-[#111827] dark:text-[#f3f4f6]">Changelog v{activeEdition.editionNumber}:</strong> {activeEdition.changeNote}
            </div>
          ) : null}

          {feedback ? (
            <div className="mt-4 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-4 py-2.5 text-xs text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#99f6e4]">
              {feedback}
            </div>
          ) : null}

          {editingEdition ? (
            <Card className="mt-6 border-[#0f766e] p-5 dark:border-[#14b8a6]">
              <h3 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">
                Publish Edition v{post.editionCount + 1}
              </h3>
              <p className="mt-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                Edition v{post.editionCount} stays preserved in history so links never break.
              </p>
              <form onSubmit={handlePublishEdition} className="mt-4 space-y-3">
                <textarea
                  value={edTitle}
                  onChange={(e) => {
                    setEdTitle(e.target.value);
                    e.currentTarget.style.height = "auto";
                    e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                  }}
                  rows={1}
                  required
                  className="w-full resize-none overflow-hidden rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#111827] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6]"
                />
                <textarea
                  value={edSummary}
                  onChange={(e) => {
                    setEdSummary(e.target.value);
                    e.currentTarget.style.height = "auto";
                    e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                  }}
                  rows={2}
                  required
                  className="w-full resize-none overflow-hidden rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2.5 text-sm text-[#4b5563] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#cbd5e1]"
                />
                <textarea
                  value={edContent}
                  onChange={(e) => setEdContent(e.target.value)}
                  rows={10}
                  required
                  className="w-full rounded-xl border border-[#e2e5ea] bg-[#f8f9f7] p-3.5 font-mono text-xs text-[#111827] focus:border-[#0f766e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6]"
                />
                <input
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                  placeholder="Required: what changed and why?"
                  required
                  minLength={5}
                  className="w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2.5 text-sm text-[#111827] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-[#4b5563] dark:text-[#cbd5e1]">
                    <input
                      type="checkbox"
                      checked={isMistakeCorrection}
                      onChange={(e) => setIsMistakeCorrection(e.target.checked)}
                      className="h-4 w-4 rounded border-[#e2e5ea] accent-[#0f766e]"
                    />
                    Mark as a mistake correction (adds public Corrected badge)
                  </label>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#4b5563] dark:text-[#cbd5e1]">
                    <label
                      className={`inline-flex h-9 cursor-pointer items-center rounded-xl border border-[#e2e5ea] bg-white px-3 text-xs font-semibold text-[#111827] whitespace-nowrap transition-colors hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#e5e7eb] dark:hover:bg-[#1e2936] ${
                        busy ? "pointer-events-none opacity-60" : ""
                      }`}
                    >
                      Upload image
                      <input
                        type="file"
                        disabled={busy}
                        accept={ACCEPTED_IMAGE_INPUT}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleEditionImageSelect(file);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <span>Visibility:</span>
                    <VisibilitySelect value={edVisibility} onChange={setEdVisibility} align="right" />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setEditingEdition(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={busy}>
                    {busy ? "Publishing..." : `Publish Edition v${post.editionCount + 1}`}
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          <div className="mt-7">
            {showDiff && previousEdition ? (
              <DiffView
                beforeLabel={`v${previousEdition.editionNumber}`}
                afterLabel={`v${activeEdition.editionNumber}`}
                beforeText={previousEdition.contentMd}
                afterText={activeEdition.contentMd}
              />
            ) : (
              <div className="bk-prose space-y-2">
                {blocks.map((block) => (
                  <div
                    key={block.id}
                    id={block.id}
                    className="group relative rounded-xl px-2 -mx-2 py-1 transition-colors hover:bg-[#f1f3f5]/80 dark:hover:bg-[#161e27]/80"
                  >
                    <div dangerouslySetInnerHTML={{ __html: block.html }} />
                    {block.type !== "heading" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPatchTargetBlock({ id: block.id, raw: block.raw });
                          setProposedExcerpt(block.raw);
                        }}
                        className="-mt-1 mb-2 inline-flex min-h-[34px] cursor-pointer items-center rounded-lg text-[11px] font-semibold text-[#6b7280] underline decoration-[#d1d5db] underline-offset-4 transition-all hover:text-[#0f766e] hover:decoration-[#0f766e] lg:absolute lg:right-2 lg:top-2 lg:m-0 lg:min-h-[26px] lg:border lg:border-[#e2e5ea] lg:bg-white lg:px-2.5 lg:no-underline lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 dark:text-[#94a3b8] dark:decoration-[#2a3441] dark:hover:text-[#2dd4bf] lg:dark:border-[#2a3441] lg:dark:bg-[#0b0f14]"
                      >
                        Suggest patch
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>

          {patchTargetBlock ? (
            <Card className="mt-8 border-[#0f766e] p-4 sm:p-5 dark:border-[#14b8a6]">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">
                  Propose patch on <span className="font-mono text-[#0f766e] dark:text-[#2dd4bf]">#{patchTargetBlock.id}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setPatchTargetBlock(null)}
                  className="cursor-pointer text-xs font-semibold text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
                >
                  Cancel
                </button>
              </div>
              <form onSubmit={handlePatchSubmit} className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {(["correction", "update", "addition", "source", "counterpoint"] as PatchType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setPatchType(type)}
                      className={`min-h-[36px] cursor-pointer rounded-xl border px-3 text-xs font-semibold capitalize transition-colors ${
                        patchType === type
                          ? "border-[#0f766e] bg-[#0f766e] text-white dark:border-[#14b8a6] dark:bg-[#14b8a6] dark:text-[#042f2e]"
                          : "border-[#e2e5ea] bg-white text-[#4b5563] hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#94a3b8] dark:hover:bg-[#1e2936] dark:hover:text-[#f3f4f6]"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
                <textarea
                  value={proposedExcerpt}
                  onChange={(e) => setProposedExcerpt(e.target.value)}
                  rows={4}
                  required
                  className="w-full rounded-xl border border-[#e2e5ea] bg-[#f8f9f7] p-3.5 font-mono text-xs text-[#111827] focus:border-[#0f766e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:focus:border-[#2dd4bf] dark:focus:bg-[#0b0f14] dark:focus:ring-[#2dd4bf]/20"
                />
                <input
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  placeholder="Why does this improve the post?"
                  required
                  className="min-h-[40px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={busy}>
                    Submit Patch Proposal
                  </Button>
                </div>
              </form>
            </Card>
          ) : null}

          <section className="mt-12 border-t border-[#e5e7eb] pt-8 dark:border-[#222c38]">
            <h2 className="bk-serif text-xl font-bold text-[#111827] dark:text-[#f3f4f6]">
              Community Patches ({post.patches.length})
            </h2>
            {post.patches.length === 0 ? (
              <p className="mt-2 text-sm text-[#4b5563] dark:text-[#94a3b8]">
                No patches yet. Use <strong>Suggest patch</strong> on any paragraph above to propose an improvement.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {post.patches.map((patch) => (
                  <Card key={patch.id} className="p-4 sm:p-5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={patch.status === "accepted" ? "pine" : patch.status === "rejected" ? "rose" : "ochre"}>
                          {patch.status}
                        </Badge>
                        <Badge tone="neutral">{patch.patchType}</Badge>
                        <span className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]">@{patch.authorHandle}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6b7280] dark:text-[#94a3b8]">#{patch.anchorBlockId}</span>
                    </div>
                    <p className="mb-3 text-sm text-[#4b5563] dark:text-[#cbd5e1]">{patch.rationale}</p>
                    <DiffView
                      beforeLabel="Original"
                      afterLabel="Proposed"
                      beforeText={patch.originalExcerpt}
                      afterText={patch.proposedExcerpt}
                    />
                    {patch.reviewNote ? (
                      <p className="mt-2 text-xs text-[#6b7280] dark:text-[#94a3b8]">Author note: {patch.reviewNote}</p>
                    ) : null}
                    {isAuthor && patch.status === "open" ? (
                      <div className="mt-3 flex flex-wrap justify-end gap-2">
                        <Button size="sm" variant="secondary" disabled={busy} onClick={() => handleReviewPatch(patch.id, "reject")}>
                          Reject
                        </Button>
                        <Button size="sm" variant="primary" disabled={busy} onClick={() => handleReviewPatch(patch.id, "accept")}>
                          Accept &amp; Publish Next Edition
                        </Button>
                      </div>
                    ) : null}
                  </Card>
                ))}
              </div>
            )}
          </section>
          <CommentsSection
            slug={post.slug}
            comments={post.comments ?? []}
            isSignedIn={Boolean(currentUserHandle)}
          />
        </article>

        {/* Responsive Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card className="p-4">
            <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6b7280] dark:text-[#94a3b8]">
              Editions
            </h3>
            <div className="flex flex-col gap-2">
              {([...post.revisions].reverse())
                .slice(0, showAllEditions ? undefined : 6)
                .map((rev) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => {
                    setSelectedEditionNum(rev.editionNumber);
                    setShowDiff(false);
                  }}
                  className={`w-full cursor-pointer rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                    rev.editionNumber === activeEdition.editionNumber
                      ? "border-[#0f766e] bg-[#f0fdfa] text-[#111827] dark:border-[#2dd4bf] dark:bg-[#042f2e]/70 dark:text-[#f3f4f6]"
                      : "border-[#e5e7eb] bg-white text-[#4b5563] hover:bg-[#f3f4f6] dark:border-[#222c38] dark:bg-[#0b0f14] dark:text-[#cbd5e1] dark:hover:bg-[#1e2936]"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold tabular-nums">
                    <span>v{rev.editionNumber}</span>
                    <span className="text-[11px] font-normal text-[#6b7280] dark:text-[#94a3b8]">
                      {new Date(rev.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      })}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-[#4b5563] dark:text-[#94a3b8]">{rev.changeNote}</p>
                </button>
              ))}
              {post.revisions.length > 6 ? (
                <button
                  type="button"
                  onClick={() => setShowAllEditions((v) => !v)}
                  className="cursor-pointer pt-1 text-center text-[11px] font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
                >
                  {showAllEditions ? "Show recent 6 editions" : `Show all ${post.revisions.length} editions`}
                </button>
              ) : null}
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6b7280] dark:text-[#94a3b8]">
              Writing Trail
            </h3>
            <p className="text-xs leading-relaxed text-[#4b5563] tabular-nums dark:text-[#cbd5e1]">
              Drafted across <strong className="text-[#111827] dark:text-[#f3f4f6]">{post.writingTrail.sessions}</strong> sessions,{" "}
              <strong className="text-[#111827] dark:text-[#f3f4f6]">{post.writingTrail.minutes} min</strong>,{" "}
              <strong className="text-[#111827] dark:text-[#f3f4f6]">{post.writingTrail.snapshots}</strong> snapshots.
            </p>
          </Card>

          <Card className="p-4">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6b7280] dark:text-[#94a3b8]">
              Freshness Stamp
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {post.freshnessStack.length > 0 ? (
                post.freshnessStack.map((item) => (
                  <Badge key={item} tone="pine">{item}</Badge>
                ))
              ) : (
                <span className="text-xs text-[#6b7280] dark:text-[#94a3b8]">No stack tags yet.</span>
              )}
            </div>
          </Card>

          {post.forks.length > 0 ? (
            <Card className="p-4">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6b7280] dark:text-[#94a3b8]">
                Forks ({post.forks.length})
              </h3>
              <ul className="space-y-2 text-xs">
                {post.forks.map((fork) => (
                  <li key={fork.slug}>
                    <Link href={`/posts/${fork.slug}`} className="font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]">
                      {fork.title}
                    </Link>
                    <div className="mt-0.5 font-mono text-[11px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
                      @{fork.authorHandle} · v{fork.editionCount}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </aside>
      </div>

      {reportOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report post"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={submitReportPost}
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#e5e7eb] bg-white p-5 text-left shadow-2xl dark:border-[#222c38] dark:bg-[#121820]"
          >
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">Report this post</h3>
              <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                Briefly explain what violates community standards or needs moderator review.
              </p>
            </div>
            {reportError ? (
              <p className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-2 text-xs text-[#be123c] dark:border-[#7f1d1d] dark:bg-[#4c0519]/40 dark:text-[#fecdd3]">
                {reportError}
              </p>
            ) : null}
            <label className="flex flex-col gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Reason</span>
              <textarea
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                rows={3}
                required
                minLength={5}
                maxLength={280}
                placeholder="Describe the issue clearly..."
                className="w-full rounded-xl border border-[#e2e5ea] bg-[#f8f9f7] p-3 text-xs text-[#111827] placeholder:text-[#6b7280] focus:border-[#0f766e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:bg-[#0b0f14] dark:focus:ring-[#2dd4bf]/20"
              />
            </label>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#6b7280] tabular-nums dark:text-[#64748b]">
                {reportReason.length}/280
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => setReportOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="danger" size="sm" disabled={busy}>
                  {busy ? "Sending..." : "Submit report"}
                </Button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
