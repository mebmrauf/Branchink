import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Button } from "@branchink/ui";
import { PostCard } from "@/components/PostCard";
import { getAppLimits } from "@branchink/core";
import { searchLivingPosts, listTopTags } from "@/lib/posts";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search Living Posts",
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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-6">
      <div>
        <h1 className="bk-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#14181c] dark:text-[#f7f5f0]">
          Search Living Posts
        </h1>
        <p className="mt-1 text-sm text-[#52524e] dark:text-[#c5ccd4]">
          Filter by title, author handle, topic tag, or verified stack.
        </p>
      </div>

      <form action="/search" method="GET" className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search postgres, cloudflare, security..."
          className="min-h-[42px] flex-1 rounded-lg border border-[#d6d1c7] bg-white px-3.5 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#171d23] dark:text-[#e7e5e0] dark:placeholder:text-[#7c8794]"
        />
        {tag ? <input type="hidden" name="tag" value={tag} /> : null}
        <Button type="submit" size="md">Search</Button>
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
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-[#134e4a] bg-[#134e4a] text-[#f7f5f0] dark:border-[#0f766e] dark:bg-[#0f766e]"
                      : "border-[#e4e0d8] bg-white text-[#52524e] hover:border-[#134e4a] hover:text-[#134e4a] dark:border-[#2f3a47] dark:bg-[#171d23] dark:text-[#c5ccd4] dark:hover:border-[#2dd4bf] dark:hover:text-[#2dd4bf]"
                  }`}
                >
                  <span>#{item.name}</span>
                  <span className={`font-mono text-[10px] tabular-nums ${active ? "text-[#c8dad6]" : "text-[#73706a]"}`}>
                    {item.count}
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="text-[11px] text-[#73706a]">
            Showing top {limits.searchTopics} topics. Type any keyword or tag above to filter older or niche topics.
          </p>
        </div>
      ) : null}

      {tag ? (
        <div className="flex items-center gap-2 text-xs text-[#52524e]">
          <span>Filtered by tag:</span>
          <Badge tone="pine">#{tag}</Badge>
          <Link href={q ? `/search?q=${encodeURIComponent(q)}` : "/search"} className="text-[#134e4a] underline">
            Clear tag
          </Link>
        </div>
      ) : null}

      <div className="flex items-center justify-between border-b border-[#14181c] pb-2 text-xs dark:border-[#2f3a47]">
        <span className="font-semibold uppercase tracking-[0.14em] text-[#14181c] dark:text-[#f7f5f0]">
          Results ({posts.length})
        </span>
        <span className="font-mono text-[11px] text-[#73706a] dark:text-[#9aa4ae]">
          {mode === "neon" ? "Live index" : "Sample index"}
        </span>
      </div>

      {posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#c6c0b4] bg-white p-8 text-center dark:border-[#2f3a47] dark:bg-[#171d23]">
          <p className="text-sm font-medium text-[#14181c] dark:text-[#f7f5f0]">No matching living posts found.</p>
          <Link href="/search" className="mt-2 inline-block text-xs font-medium text-[#134e4a] underline dark:text-[#2dd4bf]">
            Reset search
          </Link>
        </div>
      ) : (
        <div>
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
          {hasMoreResults ? (
            <p className="mt-6 text-center text-xs text-[#73706a]">
              Showing top {limits.searchResults} matches. Refine your query to narrow results.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
