"use client";

import Link from "next/link";
import { useState } from "react";
import type { LivingPostDTO } from "@branchink/core";
import { Button, Card } from "@branchink/ui";
import { ArrowRightIcon } from "./Icons";
import { PostCard } from "./PostCard";

export function HomeFeedClient({
  initialPosts,
  initialNextCursor,
  initialFeed,
  mode,
  isSignedIn,
}: {
  initialPosts: LivingPostDTO[];
  initialNextCursor: string | null;
  initialFeed: "all" | "following";
  mode: "neon" | "demo";
  isSignedIn: boolean;
}) {
  const [feed, setFeed] = useState<"all" | "following">(initialFeed);
  const [posts, setPosts] = useState<LivingPostDTO[]>(initialPosts);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [loading, setLoading] = useState(false);

  async function switchFeed(nextFeed: "all" | "following") {
    if (nextFeed === feed) return;
    setFeed(nextFeed);

    const url = new URL(window.location.href);
    url.searchParams.delete("cursor");
    if (nextFeed === "following") url.searchParams.set("feed", "following");
    else url.searchParams.delete("feed");
    window.history.replaceState(null, "", url.pathname + url.search);

    if (nextFeed === "following" && !isSignedIn) {
      setPosts([]);
      setNextCursor(null);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/posts?feed=${nextFeed}`, {
        cache: nextFeed === "following" ? "no-store" : "default",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          posts: LivingPostDTO[];
          nextCursor: string | null;
        };
        setPosts(data.posts);
        setNextCursor(data.nextCursor);
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadMore() {
    if (!nextCursor || loading) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/posts?feed=${feed}&cursor=${encodeURIComponent(nextCursor)}`,
        { cache: feed === "following" ? "no-store" : "default" }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          posts: LivingPostDTO[];
          nextCursor: string | null;
        };
        setPosts((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...data.posts.filter((p) => !seen.has(p.id))];
        });
        setNextCursor(data.nextCursor);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] pb-3 dark:border-[#222c38]">
        <div
          role="tablist"
          aria-label="Feed filter"
          className="inline-flex items-center gap-1 rounded-xl border border-[#e5e7eb] bg-[#f3f4f6] p-1 dark:border-[#222c38] dark:bg-[#0e1319]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={feed === "all"}
            onClick={() => void switchFeed("all")}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
              feed === "all"
                ? "bg-white text-[#111827] shadow-xs dark:bg-[#161e27] dark:text-[#f3f4f6]"
                : "text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
            }`}
          >
            For everyone
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={feed === "following"}
            onClick={() => void switchFeed("following")}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
              feed === "following"
                ? "bg-white text-[#0f766e] shadow-xs dark:bg-[#161e27] dark:text-[#5eead4]"
                : "text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
            }`}
          >
            Following
          </button>
        </div>
        <span className="text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">
          {feed === "following"
            ? "Your followed authors"
            : mode === "neon"
            ? "Live community feed"
            : "Sample feed"}
        </span>
      </div>

      <div className={`transition-opacity duration-150 ${loading ? "opacity-60" : "opacity-100"}`}>
        {feed === "following" && !isSignedIn ? (
          <Card className="border-dashed p-10 text-center">
            <h3 className="bk-serif text-xl font-bold text-[#111827] dark:text-[#f3f4f6]">
              Sign in to see your Following feed
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4b5563] dark:text-[#94a3b8]">
              Follow writers you enjoy to read their public and followers-only posts in one calm stream.
            </p>
            <Link href="/auth" className="mt-5 inline-block">
              <Button size="sm">Sign in</Button>
            </Link>
          </Card>
        ) : posts.length === 0 ? (
          <Card className="border-dashed p-10 text-center">
            <h3 className="bk-serif text-xl font-bold text-[#111827] dark:text-[#f3f4f6]">
              {feed === "following" ? "Your Following feed is quiet" : "No posts published yet"}
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4b5563] dark:text-[#94a3b8]">
              {feed === "following"
                ? "Follow a few writers from the Active Writers card to see their updates and followers-only posts here."
                : "Create a free account and publish your first Edition. Every future update stays clear, readable, and open to community feedback."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              {feed === "following" ? (
                <Button variant="secondary" size="sm" onClick={() => void switchFeed("all")}>
                  Browse all posts
                </Button>
              ) : (
                <>
                  <Link href="/auth">
                    <Button variant="secondary" size="sm">Create account</Button>
                  </Link>
                  <Link href="/write">
                    <Button size="sm">Write first post</Button>
                  </Link>
                </>
              )}
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
            {nextCursor ? (
              <div className="flex items-center justify-center pt-2">
                <Button variant="secondary" size="sm" disabled={loading} onClick={() => void loadMore()}>
                  {loading ? "Loading..." : "Load older posts"}
                  {!loading ? <ArrowRightIcon className="h-3.5 w-3.5" /> : null}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
