import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Button, Card } from "@branchink/ui";
import { getAppLimits } from "@branchink/core";
import { SearchIcon } from "@/components/Icons";
import { PostCard } from "@/components/PostCard";
import { searchLivingPosts, listTopTags } from "@/lib/posts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Explore Topics & Search",
  description: "Explore living posts by title, author handle, or topic tag on BranchInk.",
  alternates: { canonical: "/search" },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tag?: string }>;
}) {
  const limits = getAppLimits();
  const { q = "", tag = "" } = await searchParams;
  const [{ posts: matchedPosts, mode }, allTags] = await Promise.all([
    searchLivingPosts(q, tag),
    listTopTags(limits.searchTopics),
  ]);
  const posts = matchedPosts.slice(0, limits.searchResults);
  const hasMoreResults = matchedPosts.length > limits.searchResults;

  return (
    <div className="bk-container py-[clamp(1.75rem,3vw,2.75rem)] space-y-6">
      <div className="max-w-2xl">
        <h1 className="bk-serif text-[clamp(1.8rem,3.4vw,2.35rem)] font-bold tracking-[-0.025em] text-[#111827] dark:text-[#f3f4f6]">
          Explore &amp; Search
        </h1>
        <p className="mt-1.5 text-sm sm:text-[15px] text-[#4b5563] dark:text-[#cbd5e1]">
          Find living posts by keyword, topic tag, or author handle.
        </p>
      </div>

      <form action="/search" method="GET" className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280] dark:text-[#94a3b8]" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            aria-label="Search posts"
            placeholder="Try postgres, cloudflare, security, nextjs..."
            className="min-h-[46px] w-full rounded-xl border border-[#e2e5ea] bg-white pl-10 pr-4 text-sm text-[#111827] placeholder:text-[#6b7280] shadow-xs transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#121820] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
          />
        </div>
        {tag ? <input type="hidden" name="tag" value={tag} /> : null}
        <Button type="submit" size="md" className="min-h-[46px] px-6">
          Search
        </Button>
      </form>

      {allTags.length > 0 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {allTags.map((item) => {
              const active = item.name.toLowerCase() === tag.toLowerCase();
              return (
                <Link
                  key={item.name}
                  href={active ? "/search" : `/search?tag=${encodeURIComponent(item.name)}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#0f766e] bg-[#0f766e] text-white dark:border-[#14b8a6] dark:bg-[#14b8a6] dark:text-[#042f2e]"
                      : "border-[#e5e7eb] bg-white text-[#4b5563] hover:border-[#0f766e] hover:text-[#0f766e] dark:border-[#2a3441] dark:bg-[#121820] dark:text-[#cbd5e1] dark:hover:border-[#2dd4bf] dark:hover:text-[#2dd4bf]"
                  }`}
                >
                  <span>#{item.name}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums ${
                      active ? "text-[#ccfbf1] dark:text-[#042f2e]/80" : "text-[#6b7280] dark:text-[#94a3b8]"
                    }`}
                  >
                    {item.count}
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="text-xs text-[#6b7280] dark:text-[#94a3b8]">
            Showing top {limits.searchTopics} topics. Search above to discover any older or niche topic.
          </p>
        </div>
      ) : null}

      {tag ? (
        <div className="flex items-center gap-2 text-xs text-[#4b5563] dark:text-[#cbd5e1]">
          <span>Filtered by:</span>
          <Badge tone="pine">#{tag}</Badge>
          <Link
            href={q ? `/search?q=${encodeURIComponent(q)}` : "/search"}
            className="font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
          >
            Clear filter
          </Link>
        </div>
      ) : null}

      <div className="flex items-center justify-between border-b border-[#e5e7eb] pb-2.5 text-xs dark:border-[#222c38]">
        <span className="font-bold text-[#111827] dark:text-[#f3f4f6]">
          {posts.length} {posts.length === 1 ? "result" : "results"}
        </span>
        <span className="text-[#6b7280] dark:text-[#94a3b8]">
          {mode === "neon" ? "Live community feed" : "Sample feed"}
        </span>
      </div>

      {posts.length === 0 ? (
        <Card className="border-dashed p-10 text-center">
          <p className="text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
            No matching posts found
          </p>
          <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
            Try a broader keyword or clear your selected topic filter.
          </p>
          <Link href="/search" className="mt-4 inline-block">
            <Button variant="secondary" size="sm">Reset search</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
          {hasMoreResults ? (
            <p className="pt-2 text-center text-xs text-[#6b7280] dark:text-[#94a3b8]">
              Showing top {limits.searchResults} matches. Refine your query to narrow results.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
