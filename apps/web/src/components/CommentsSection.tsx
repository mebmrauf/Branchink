"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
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
  comments,
  isSignedIn,
}: {
  slug: string;
  comments: CommentDTO[];
  isSignedIn: boolean;
}) {
  const router = useRouter();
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
    const data = (await res.json()) as { error?: string };
    setBusy(false);

    if (!res.ok) {
      setFeedback(data.error ?? "Unable to post comment.");
      return;
    }

    setBodyMd("");
    setReplyToId(null);
    setFeedback("Reply posted.");
    router.refresh();
  }

  return (
    <section className="mt-12 border-t border-[#e4e0d8] pt-8 dark:border-[#252e38]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="bk-serif text-xl font-bold text-[#14181c] dark:text-[#f7f5f0]">
          Discussion ({comments.length})
        </h2>
      </div>

      {isSignedIn ? (
        <Card className="mb-6 p-4">
          <form onSubmit={(e) => submitComment(e, replyToId)} className="space-y-3">
            {replyToId ? (
              <div className="flex items-center justify-between rounded bg-[#e8f0ee] px-2.5 py-1 text-xs text-[#134e4a]">
                <span>Replying to thread comment</span>
                <button type="button" onClick={() => setReplyToId(null)} className="font-semibold underline">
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
                  className={`min-h-[30px] rounded-md border px-2.5 text-xs font-medium capitalize transition-colors ${
                    replyType === type
                      ? "border-[#134e4a] bg-[#134e4a] text-[#f7f5f0] dark:border-[#0f766e] dark:bg-[#0f766e]"
                      : "border-[#d6d1c7] bg-white text-[#52524e] hover:bg-[#efece6] dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#c5ccd4] dark:hover:bg-[#1f2933]"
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
              className="w-full rounded-lg border border-[#d6d1c7] bg-[#f7f5f0] p-3 text-sm text-[#14181c] focus:border-[#134e4a] focus:bg-white focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0] dark:focus:border-[#2dd4bf]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#73706a]">
                {feedback ?? "Threads support up to 4 nested reply levels."}
              </span>
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? "Posting..." : replyToId ? "Post reply" : "Post comment"}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <div className="mb-6 rounded-lg border border-[#e4e0d8] bg-white px-4 py-3 text-xs text-[#52524e] dark:border-[#252e38] dark:bg-[#171d23] dark:text-[#c5ccd4]">
          <Link href="/auth" className="font-semibold text-[#134e4a] underline underline-offset-2 dark:text-[#2dd4bf]">
            Sign in
          </Link>{" "}
          to join the discussion or submit a reply.
        </div>
      )}

      {comments.length === 0 ? (
        <p className="text-sm text-[#73706a]">No comments yet. Start the thread above.</p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => {
            const indent = Math.min(comment.depth, 4) * 18;
            return (
              <div
                key={comment.id}
                style={{ marginLeft: `${indent}px` }}
                className="rounded-lg border border-[#e4e0d8] bg-white p-4 dark:border-[#252e38] dark:bg-[#171d23]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/u/${comment.authorHandle}`} className="font-semibold text-[#14181c] hover:text-[#134e4a] dark:text-[#f7f5f0] dark:hover:text-[#2dd4bf]">
                      {comment.authorName}
                    </Link>
                    <span className="text-[#73706a] dark:text-[#9aa4ae]">@{comment.authorHandle}</span>
                    {comment.replyType !== "general" ? (
                      <Badge tone={toneForReply(comment.replyType)}>{comment.replyType}</Badge>
                    ) : null}
                  </div>
                  <time className="font-mono text-[11px] text-[#73706a] tabular-nums dark:text-[#9aa4ae]">
                    {new Date(comment.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                  </time>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#292c2f] dark:text-[#d4dde5]">
                  {comment.bodyMd}
                </p>
                {isSignedIn && comment.depth < 4 ? (
                  <button
                    type="button"
                    onClick={() => setReplyToId(comment.id)}
                    className="mt-2 text-[11px] font-medium text-[#134e4a] hover:underline dark:text-[#2dd4bf]"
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
