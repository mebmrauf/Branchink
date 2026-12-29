import Link from "next/link";
import { Badge } from "@branchink/ui";
import type { LivingPostDTO } from "@branchink/core";
import { ClockIcon, GitBranchIcon, GitPullIcon } from "./Icons";

export function PostCard({ post }: { post: LivingPostDTO }) {
  const latest = post.revisions.at(-1);
  if (!latest) return null;

  const hasCorrection = post.revisions.some((r) => r.isMistakeCorrection);
  const openPatchCount = post.patches.filter((p) => p.status === "open").length;
  const formattedDate = new Date(post.updatedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <article className="group rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#0f766e]/50 hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)] dark:border-[#222c38] dark:bg-[#121820] dark:shadow-none dark:hover:border-[#2dd4bf]/50">
      {/* Top author + date row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={`/u/${post.authorHandle}`}
            aria-label={`View profile for ${post.authorName}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#99f6e4] bg-[#f0fdfa] text-xs font-bold text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e] dark:text-[#5eead4]"
          >
            {post.authorImageUrl ? (
              <img
                src={post.authorImageUrl}
                alt={post.authorName}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              post.authorName.slice(0, 1).toUpperCase()
            )}
          </Link>
          <div className="min-w-0 leading-tight">
            <div className="flex flex-wrap items-center gap-x-1.5 text-xs">
              <Link
                href={`/u/${post.authorHandle}`}
                className="font-semibold text-[#111827] hover:text-[#0f766e] dark:text-[#f3f4f6] dark:hover:text-[#2dd4bf]"
              >
                {post.authorName}
              </Link>
              <Link
                href={`/u/${post.authorHandle}`}
                className="text-[#6b7280] hover:underline dark:text-[#94a3b8]"
              >
                @{post.authorHandle}
              </Link>
              {post.coauthors.length > 0 ? (
                <span className="font-medium text-[#0f766e] dark:text-[#5eead4]">
                  +{post.coauthors.length} co-author{post.coauthors.length > 1 ? "s" : ""}
                </span>
              ) : null}
            </div>
            <time className="text-[11px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
              Updated {formattedDate}
            </time>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {post.visibility === "followers" ? <Badge tone="ochre">Followers</Badge> : null}
          {post.visibility === "private" ? <Badge tone="rose">Private</Badge> : null}
          <Badge tone="pine">Edition {post.editionCount}</Badge>
          {hasCorrection ? <Badge tone="ochre">Corrected</Badge> : null}
          {openPatchCount > 0 ? (
            <Badge tone="neutral">
              {openPatchCount} open {openPatchCount === 1 ? "suggestion" : "suggestions"}
            </Badge>
          ) : null}
        </div>
      </div>

      {/* Title & summary */}
      <Link
        href={`/posts/${post.slug}`}
        className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:focus-visible:ring-[#2dd4bf]"
      >
        <h2 className="bk-serif text-xl sm:text-[1.45rem] font-bold tracking-[-0.02em] leading-snug text-[#111827] transition-colors group-hover:text-[#0f766e] dark:text-[#f3f4f6] dark:group-hover:text-[#2dd4bf]">
          {latest.title}
        </h2>
        <p className="mt-2 max-w-[66ch] text-sm sm:text-[15px] leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
          {latest.summary}
        </p>
      </Link>

      {/* Fork lineage note */}
      {post.forkedFrom ? (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#f3f4f6] px-2.5 py-1 text-[11px] font-medium text-[#4b5563] dark:bg-[#1a222d] dark:text-[#cbd5e1]">
          <GitBranchIcon className="h-3 w-3 shrink-0 text-[#0f766e] dark:text-[#5eead4]" />
          Forked from @{post.forkedFrom.authorHandle} (Edition {post.forkedFrom.editionNumber})
        </p>
      ) : null}

      {/* Footer: tags + plain-English stats */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f3f5] pt-3.5 dark:border-[#1e2733]">
        <div className="flex flex-wrap items-center gap-1.5">
          {post.tags.slice(0, 3).map((tag) => (
            <Link
              key={tag}
              href={`/search?tag=${encodeURIComponent(tag)}`}
              className="rounded-lg bg-[#f3f4f6] px-2.5 py-1 text-[11px] font-medium text-[#4b5563] transition-colors hover:bg-[#e6f4f1] hover:text-[#0f766e] dark:bg-[#1a222d] dark:text-[#cbd5e1] dark:hover:bg-[#042f2e] dark:hover:text-[#5eead4]"
            >
              #{tag}
            </Link>
          ))}
          {post.tags.length > 3 ? (
            <span className="px-1 text-[11px] font-medium text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
              +{post.tags.length - 3} more
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3.5 text-xs text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
          <span
            className="inline-flex items-center gap-1"
            title={`Drafted across ${post.writingTrail.sessions} writing ${post.writingTrail.sessions === 1 ? "session" : "sessions"}`}
          >
            <ClockIcon className="h-3.5 w-3.5" />
            {post.writingTrail.minutes} min
          </span>
          <span className="inline-flex items-center gap-1" title="Suggested edits">
            <GitPullIcon className="h-3.5 w-3.5" />
            {post.patchCount} {post.patchCount === 1 ? "edit" : "edits"}
          </span>
          <span className="inline-flex items-center gap-1" title="Forks created">
            <GitBranchIcon className="h-3.5 w-3.5" />
            {post.forkCount} {post.forkCount === 1 ? "fork" : "forks"}
          </span>
        </div>
      </div>
    </article>
  );
}
