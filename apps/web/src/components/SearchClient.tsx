"use client";

import { useState } from "react";
import type { LivingPostDTO } from "@branchink/core";
import { Badge, Button, Card } from "@branchink/ui";
import { SearchIcon } from "./Icons";
import { PostCard } from "./PostCard";

export function SearchClient({
  initialQuery,
  initialTag,
  initialPosts,
  initialHasMore,
  mode,
  allTags,
  searchTopicsLimit,
  searchResultsLimit,
}: {
  initialQuery: string;
  initialTag: string;
  initialPosts: LivingPostDTO[];
  initialHasMore: boolean;
  mode: "neon" | "demo";
  allTags: Array<{ name: string; count: number }>;
  searchTopicsLimit: number;
  searchResultsLimit: number;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [tag, setTag] = useState(initialTag);
  const [posts, setPosts] = useState<LivingPostDTO[]>(initialPosts);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);

  async function executeSearch(nextQ: string, nextTag: string) {
    setLoading(true);
    setTag(nextTag);
    try {
      const url = new URL(window.location.href);
      if (nextQ.trim()) url.searchParams.set("q", nextQ.trim());
      else url.searchParams.delete("q");
      if (nextTag.trim()) url.searchParams.set("tag", nextTag.trim());
      else url.searchParams.delete("tag");
      window.history.replaceState(null, "", url.pathname + url.search);

      const res = await fetch(
        `/api/search?q=${encodeURIComponent(nextQ.trim())}&tag=${encodeURIComponent(nextTag.trim())}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          posts: LivingPostDTO[];
          hasMore: boolean;
        };
        setPosts(data.posts);
        setHasMore(data.hasMore);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeSearch(query, tag);
        }}
        className="flex flex-col gap-2.5 sm:flex-row"
      >
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280] dark:text-[#94a3b8]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search posts"
            placeholder="Try postgres, cloudflare, security, nextjs..."
            className="min-h-[46px] w-full rounded-xl border border-[#e2e5ea] bg-white pl-10 pr-4 text-sm text-[#111827] placeholder:text-[#6b7280] shadow-xs transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#121820] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
          />
        </div>
        <Button type="submit" size="md" disabled={loading} className="min-h-[46px] px-6">
          {loading ? "Searching..." : "Search"}
        </Button>
      </form>

      {allTags.length > 0 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {allTags.map((item) => {
              const active = item.name.toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={item.name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void executeSearch(query, active ? "" : item.name)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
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
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[#6b7280] dark:text-[#94a3b8]">
            Showing top {searchTopicsLimit} topics. Search above to discover any older or niche topic.
          </p>
        </div>
      ) : null}

      {tag ? (
        <div className="flex items-center gap-2 text-xs text-[#4b5563] dark:text-[#cbd5e1]">
          <span>Filtered by:</span>
          <Badge tone="pine">#{tag}</Badge>
          <button
            type="button"
            onClick={() => void executeSearch(query, "")}
            className="cursor-pointer font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
          >
            Clear filter
          </button>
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

      <div className={`transition-opacity duration-150 ${loading ? "opacity-60" : "opacity-100"}`}>
        {posts.length === 0 ? (
          <Card className="border-dashed p-10 text-center">
            <p className="text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
              No matching posts found
            </p>
            <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              Try a broader keyword or clear your selected topic filter.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => {
                setQuery("");
                void executeSearch("", "");
              }}
            >
              Reset search
            </Button>
          </Card>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
            {hasMore ? (
              <p className="pt-2 text-center text-xs text-[#6b7280] dark:text-[#94a3b8]">
                Showing top {searchResultsLimit} matches. Refine your query to narrow results.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
