"use client";

import Link from "next/link";
import { useState } from "react";
import type { CommentDTO, ReplyType } from "@branchink/core";
import { Badge, Button, Card } from "@branchink/ui";

const REPLY_TYPES: ReplyType[] = ["general", "question", "experience", "counterpoint"];

function toneForReply(type: ReplyType): "neutral" | "pine" | "ochre" | "rose" {
  if (type === "question") return "pine";
  if (type === "counterpoint") return "ochre";
  if (type === "experience") return "neutral";
  return "neutral";
}

export function CommentsSection({
  slug,
  comments: initialComments,
  isSignedIn,
}: {
  slug: string;
  comments: CommentDTO[];
  isSignedIn: boolean;
}) {
  const [comments, setComments] = useState<CommentDTO[]>(initialComments);
  const [bodyMd, setBodyMd] = useState("");
  const [replyType, setReplyType] = useState<ReplyType>("general");
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitComment(e: React.FormEvent, parentId: string | null) {
    e.preventDefault();
    if (!bodyMd.trim()) return;
    setBusy(true);
    setFeedback(null);

    const res = await fetch(`/api/posts/${slug}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bodyMd,
        parentCommentId: parentId,
        replyType,
      }),
    });
    const data = (await res.json()) as { error?: string; comment?: CommentDTO };
    setBusy(false);

    if (!res.ok) {
      setFeedback(data.error ?? "Unable to post comment.");
      return;
    }

    if (data.comment) {
      setComments((prev) => {
        if (!parentId) return [...prev, data.comment!];
        const idx = prev.findIndex((c) => c.id === parentId);
        if (idx === -1) return [...prev, data.comment!];
        return [...prev.slice(0, idx + 1), data.comment!, ...prev.slice(idx + 1)];
      });
    }
    setBodyMd("");
    setReplyToId(null);
    setFeedback("Reply posted.");
  }

  return (
    <section className="mt-12 border-t border-[#e5e7eb] pt-8 dark:border-[#222c38]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="bk-serif text-xl font-bold text-[#111827] dark:text-[#f3f4f6]">
          Discussion ({comments.length})
        </h2>
      </div>

      {isSignedIn ? (
        <Card className="mb-6 p-4 sm:p-5">
          <form onSubmit={(e) => submitComment(e, replyToId)} className="space-y-3">
            {replyToId ? (
              <div className="flex items-center justify-between rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-3 py-1.5 text-xs text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]">
                <span>Replying to thread comment</span>
                <button type="button" onClick={() => setReplyToId(null)} className="cursor-pointer font-semibold underline">
                  Cancel
                </button>
              </div>
            ) : null}

            <div className="flex flex-wrap gap-1.5">
              {REPLY_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setReplyType(type)}
                  className={`min-h-[34px] cursor-pointer rounded-xl border px-3 text-xs font-semibold capitalize transition-colors ${
                    replyType === type
                      ? "border-[#0f766e] bg-[#0f766e] text-white dark:border-[#14b8a6] dark:bg-[#14b8a6] dark:text-[#042f2e]"
                      : "border-[#e2e5ea] bg-white text-[#4b5563] hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#94a3b8] dark:hover:bg-[#1e2936] dark:hover:text-[#f3f4f6]"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            <textarea
              value={bodyMd}
              onChange={(e) => setBodyMd(e.target.value)}
              rows={3}
              required
              placeholder="Share a question, counterpoint, or real-world experience..."
              className="w-full rounded-xl border border-[#e2e5ea] bg-[#f8f9f7] p-3.5 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:bg-[#0b0f14] dark:focus:ring-[#2dd4bf]/20"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                {feedback ?? "Threads support up to 4 nested reply levels."}
              </span>
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? "Posting..." : replyToId ? "Post reply" : "Post comment"}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <div className="mb-6 rounded-xl border border-[#e5e7eb] bg-white px-4 py-3 text-xs text-[#4b5563] dark:border-[#222c38] dark:bg-[#121820] dark:text-[#94a3b8]">
          <Link href="/auth" className="font-semibold text-[#0f766e] underline underline-offset-2 dark:text-[#2dd4bf]">
            Sign in
          </Link>{" "}
          to join the discussion or submit a reply.
        </div>
      )}

      {comments.length === 0 ? (
        <p className="text-sm text-[#6b7280] dark:text-[#94a3b8]">No comments yet. Start the thread above.</p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => {
            const indent = Math.min(comment.depth, 4) * 18;
            return (
              <div
                key={comment.id}
                style={{ marginLeft: `${indent}px` }}
                className="rounded-xl border border-[#e5e7eb] bg-white p-4 dark:border-[#222c38] dark:bg-[#121820]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/u/${comment.authorHandle}`} className="font-semibold text-[#111827] hover:text-[#0f766e] dark:text-[#f3f4f6] dark:hover:text-[#2dd4bf]">
                      {comment.authorName}
                    </Link>
                    <span className="text-[#6b7280] dark:text-[#94a3b8]">@{comment.authorHandle}</span>
                    {comment.replyType !== "general" ? (
                      <Badge tone={toneForReply(comment.replyType)}>{comment.replyType}</Badge>
                    ) : null}
                  </div>
                  <time className="font-mono text-[11px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
                    {new Date(comment.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                  </time>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#374151] dark:text-[#cbd5e1]">
                  {comment.bodyMd}
                </p>
                {isSignedIn && comment.depth < 4 ? (
                  <button
                    type="button"
                    onClick={() => setReplyToId(comment.id)}
                    className="mt-2 cursor-pointer text-[11px] font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
                  >
                    Reply
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
