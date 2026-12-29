import Link from "next/link";
import { Badge, Card } from "@branchink/ui";
import type { LivingPostDTO } from "@branchink/core";

export function PostCard({ post }: { post: LivingPostDTO }) {
  const latest = post.revisions.at(-1);
  if (!latest) return null;

  const hasCorrection = post.revisions.some((r) => r.isMistakeCorrection);
  const openPatchCount = post.patches.filter((p) => p.status === "open").length;

  return (
    <Card className="p-6 transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Badge tone="emerald">v{post.editionCount}</Badge>
        {hasCorrection ? <Badge tone="amber">Mistake corrected</Badge> : null}
        {post.forkedFrom ? (
          <Badge tone="neutral">Forked from @{post.forkedFrom.authorHandle} v{post.forkedFrom.editionNumber}</Badge>
        ) : null}
        {openPatchCount > 0 ? <Badge tone="neutral">{openPatchCount} open patch</Badge> : null}
        <span className="ml-auto text-xs text-stone-400">
          {new Date(post.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
        </span>
      </div>

      <Link href={`/posts/${post.slug}`} className="group block">
        <h2 className="text-xl font-semibold tracking-tight text-stone-900 group-hover:text-teal-800 transition-colors">
          {latest.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">{latest.summary}</p>
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {post.freshnessStack.slice(0, 3).map((item) => (
          <span
            key={item}
            className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600"
          >
            Verified: {item}
          </span>
        ))}
      </div>

      <div className="mt-5 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
        <div className="flex items-center gap-2">
          <span className="font-medium text-stone-800">{post.authorName}</span>
          <span>@{post.authorHandle}</span>
          {post.coauthors.length > 0 ? (
            <span className="text-teal-700">+ {post.coauthors.length} co-author</span>
          ) : null}
        </div>

        <div className="flex items-center gap-4">
          <span title="Writing Trail">
            {post.writingTrail.sessions} sessions · {post.writingTrail.minutes}m
          </span>
          <span>{post.patchCount} patches</span>
          <span>{post.forkCount} forks</span>
        </div>
      </div>
    </Card>
  );
}
