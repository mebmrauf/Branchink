import Link from "next/link";
import { Badge } from "@branchink/ui";
import type { LivingPostDTO } from "@branchink/core";

export function PostCard({ post }: { post: LivingPostDTO }) {
  const latest = post.revisions.at(-1);
  if (!latest) return null;

  const hasCorrection = post.revisions.some((r) => r.isMistakeCorrection);
  const openPatchCount = post.patches.filter((p) => p.status === "open").length;

  return (
    <article className="group border-b border-[#e4e0d8] py-6 first:pt-2 last:border-b-0 sm:py-7 dark:border-[#252e38]">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <Badge tone="pine">v{post.editionCount}</Badge>
        {hasCorrection ? <Badge tone="ochre">Correction logged</Badge> : null}
        {post.forkedFrom ? (
          <Badge tone="neutral">Fork of @{post.forkedFrom.authorHandle} v{post.forkedFrom.editionNumber}</Badge>
        ) : null}
        {openPatchCount > 0 ? <Badge tone="neutral">{openPatchCount} open patch</Badge> : null}
        <time className="text-xs text-[#73706a] tabular-nums sm:ml-auto dark:text-[#9aa4ae]">
          {new Date(post.updatedAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: "UTC",
          })}
        </time>
      </div>

      <Link href={`/posts/${post.slug}`} className="block focus-visible:outline-none">
        <h2 className="bk-serif text-xl sm:text-2xl font-bold tracking-[-0.02em] leading-snug text-[#14181c] transition-colors group-hover:text-[#134e4a] dark:text-[#f7f5f0] dark:group-hover:text-[#2dd4bf]">
          {latest.title}
        </h2>
        <p className="mt-2 max-w-2xl text-sm sm:text-[15px] leading-relaxed text-[#52524e] dark:text-[#c5ccd4]">
          {latest.summary}
        </p>
      </Link>

      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
        {post.tags.slice(0, 3).map((tag) => (
          <Link
            key={tag}
            href={`/search?tag=${encodeURIComponent(tag)}`}
            className="rounded border border-[#e4e0d8] bg-[#efece6] px-2 py-0.5 text-[11px] font-medium text-[#52524e] hover:border-[#134e4a] hover:text-[#134e4a] dark:border-[#2f3a47] dark:bg-[#171d23] dark:text-[#c5ccd4] dark:hover:border-[#2dd4bf] dark:hover:text-[#2dd4bf]"
          >
            #{tag}
          </Link>
        ))}
        {post.tags.length > 3 ? (
          <span className="text-[11px] font-medium text-[#73706a] tabular-nums">
            +{post.tags.length - 3}
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-[#73706a] dark:text-[#9aa4ae]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link href={`/u/${post.authorHandle}`} className="font-semibold text-[#14181c] hover:text-[#134e4a] dark:text-[#f7f5f0] dark:hover:text-[#2dd4bf]">
            {post.authorName}
          </Link>
          <Link href={`/u/${post.authorHandle}`} className="hover:underline">
            @{post.authorHandle}
          </Link>
          {post.coauthors.length > 0 ? (
            <span className="font-medium text-[#134e4a] dark:text-[#2dd4bf]">+{post.coauthors.length} co-author</span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
          <span title="Writing Trail">
            {post.writingTrail.sessions} sess / {post.writingTrail.minutes}m
          </span>
          <span>{post.patchCount} {post.patchCount === 1 ? "patch" : "patches"}</span>
          <span>{post.forkCount} {post.forkCount === 1 ? "fork" : "forks"}</span>
        </div>
      </div>
    </article>
  );
}
