import Link from "next/link";
import { Badge } from "@branchink/ui";
import type { LivingPostDTO } from "@branchink/core";

export function PostCard({ post }: { post: LivingPostDTO }) {
  const latest = post.revisions.at(-1);
  if (!latest) return null;

  const hasCorrection = post.revisions.some((r) => r.isMistakeCorrection);
  const openPatchCount = post.patches.filter((p) => p.status === "open").length;

  return (
    <article className="group border-b border-[#e4e0d8] py-6 first:pt-2 last:border-b-0 sm:py-7">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <Badge tone="pine">v{post.editionCount}</Badge>
        {hasCorrection ? <Badge tone="ochre">Correction logged</Badge> : null}
        {post.forkedFrom ? (
          <Badge tone="neutral">Fork of @{post.forkedFrom.authorHandle} v{post.forkedFrom.editionNumber}</Badge>
        ) : null}
        {openPatchCount > 0 ? <Badge tone="neutral">{openPatchCount} open patch</Badge> : null}
        <time className="text-xs text-[#73706a] tabular-nums sm:ml-auto">
          {new Date(post.updatedAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })}
        </time>
      </div>

      <Link href={`/posts/${post.slug}`} className="block focus-visible:outline-none">
        <h2 className="bk-serif text-xl sm:text-2xl font-bold tracking-[-0.02em] leading-snug text-[#14181c] transition-colors group-hover:text-[#134e4a]">
          {latest.title}
        </h2>
        <p className="mt-2 max-w-2xl text-sm sm:text-[15px] leading-relaxed text-[#52524e]">
          {latest.summary}
        </p>
      </Link>

      <div className="mt-3.5 flex flex-wrap gap-1.5">
        {post.freshnessStack.slice(0, 3).map((item) => (
          <span
            key={item}
            className="rounded border border-[#e4e0d8] bg-[#efece6] px-2 py-0.5 text-[11px] font-medium text-[#52524e]"
          >
            {item}
          </span>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-[#73706a]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-[#14181c]">{post.authorName}</span>
          <span>@{post.authorHandle}</span>
          {post.coauthors.length > 0 ? (
            <span className="font-medium text-[#134e4a]">+{post.coauthors.length} co-author</span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
          <span title="Writing Trail">
            {post.writingTrail.sessions} sess / {post.writingTrail.minutes}m
          </span>
          <span>{post.patchCount} patches</span>
          <span>{post.forkCount} forks</span>
        </div>
      </div>
    </article>
  );
}
