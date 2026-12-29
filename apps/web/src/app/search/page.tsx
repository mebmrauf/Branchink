import type { Metadata } from "next";
import { getAppLimits } from "@branchink/core";
import { SearchClient } from "@/components/SearchClient";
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
  const hasMore = matchedPosts.length > limits.searchResults;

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

      <SearchClient
        initialQuery={q}
        initialTag={tag}
        initialPosts={posts}
        initialHasMore={hasMore}
        mode={mode}
        allTags={allTags}
        searchTopicsLimit={limits.searchTopics}
        searchResultsLimit={limits.searchResults}
      />
    </div>
  );
}
