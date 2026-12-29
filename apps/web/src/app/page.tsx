import Link from "next/link";
import { Button, Card } from "@branchink/ui";
import { getAppLimits } from "@branchink/core";
import { HeroInteractiveDemo } from "@/components/HeroInteractiveDemo";
import { ArrowRightIcon, GitBranchIcon, GitPullIcon, PenIcon } from "@/components/Icons";
import { PostCard } from "@/components/PostCard";
import { listActiveAuthors, listLivingPosts, listTopTags } from "@/lib/posts";
import { getCurrentWebSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string; feed?: string }>;
}) {
  const { cursor, feed: rawFeed } = await searchParams;
  const session = await getCurrentWebSession();
  const feed = rawFeed === "following" ? "following" : "all";
  const limits = getAppLimits();
  const [{ posts, nextCursor, mode }, topTags, activeAuthors] = await Promise.all([
    listLivingPosts({
      cursor,
      limit: limits.homePosts,
      feed,
      viewerUserId: session?.sub,
    }),
    listTopTags(limits.homeTopics),
    listActiveAuthors(5),
  ]);
  const hasMorePosts = Boolean(nextCursor);

  const totalEditions = posts.reduce((acc, p) => acc + p.editionCount, 0);
  const totalPatches = posts.reduce((acc, p) => acc + p.patchCount, 0);
  const totalForks = posts.reduce((acc, p) => acc + p.forkCount, 0);

  return (
    <div className="bk-container py-[clamp(1.75rem,3.2vw,3rem)] space-y-10">
      {/* Hero section */}
      <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-[#99f6e4] bg-[#f0fdfa] px-3 py-1 text-xs font-semibold text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0f766e] dark:bg-[#2dd4bf]" />
            Open, evolving articles for everyone
          </p>
          <h1 className="bk-serif mt-4 text-[clamp(2.15rem,4.5vw,3.4rem)] font-bold leading-[1.06] tracking-[-0.025em] text-[#111827] dark:text-[#f3f4f6]">
            Write posts that stay accurate over time.
          </h1>
          <p className="mt-4 max-w-[54ch] text-[15.5px] sm:text-[17px] leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            Unlike static blogs that quietly go outdated, every BranchInk post keeps clear
            Editions, lets readers suggest improvements for co-author credit, and supports one-click
            forks with full credit.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
            <Link href="/write" className="w-full sm:w-auto">
              <Button size="md" className="w-full sm:w-auto">
                <PenIcon className="h-4 w-4" />
                Write a post
              </Button>
            </Link>
            <Link
              href="/posts/neon-postgres-cloudflare-workers-notes"
              className="w-full sm:w-auto"
            >
              <Button variant="secondary" size="md" className="w-full sm:w-auto">
                See a live example
                <ArrowRightIcon className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        <HeroInteractiveDemo />
      </section>

      {/* Plain-English 3-step explainer */}
      <section aria-label="How BranchInk works" className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          {
            step: "1",
            icon: PenIcon,
            title: "Write & publish Editions",
            desc: "Every update saves a new Edition with a short note showing what changed and why.",
          },
          {
            step: "2",
            icon: GitPullIcon,
            title: "Accept reader suggestions",
            desc: "Readers highlight any paragraph to propose a fix. Accept it and they become a co-author.",
          },
          {
            step: "3",
            icon: GitBranchIcon,
            title: "Fork with full credit",
            desc: "Build your own version of any guide while automatically linking back to the original.",
          },
        ].map(({ step, icon: Icon, title, desc }) => (
          <Card key={step} className="p-4 sm:p-5 flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f0fdfa] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]">
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">
                {title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#4b5563] dark:text-[#94a3b8]">
                {desc}
              </p>
            </div>
          </Card>
        ))}
      </section>

      {/* Bounded topic pills */}
      <section aria-label="Browse by topic" className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-semibold text-[#6b7280] dark:text-[#94a3b8]">
          Popular topics:
        </span>
        <Link
          href="/"
          className="rounded-full border border-[#0f766e] bg-[#0f766e] px-3.5 py-1.5 text-xs font-semibold text-white dark:border-[#14b8a6] dark:bg-[#14b8a6] dark:text-[#042f2e]"
        >
          All
        </Link>
        {topTags.map((tag) => (
          <Link
            key={tag.name}
            href={`/search?tag=${encodeURIComponent(tag.name)}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e7eb] bg-white px-3 py-1.5 text-xs font-medium text-[#4b5563] transition-colors hover:border-[#0f766e] hover:text-[#0f766e] dark:border-[#2a3441] dark:bg-[#121820] dark:text-[#cbd5e1] dark:hover:border-[#2dd4bf] dark:hover:text-[#2dd4bf]"
          >
            <span>#{tag.name}</span>
            <span className="font-mono text-[10px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
              {tag.count}
            </span>
          </Link>
        ))}
        <Link
          href="/search"
          className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
        >
          Browse all
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </section>

      {mode === "demo" ? (
        <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-xs leading-relaxed text-[#b45309] dark:border-[#92400e] dark:bg-[#451a03]/40 dark:text-[#fcd34d]">
          <strong>Preview mode active.</strong> Showing read-only sample posts.
        </div>
      ) : null}

      {/* Main feed + sticky right sidebar */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-10 items-start">
        <section className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] pb-3 dark:border-[#222c38]">
            <div role="tablist" aria-label="Feed filter" className="inline-flex items-center gap-1 rounded-xl border border-[#e5e7eb] bg-[#f3f4f6] p-1 dark:border-[#222c38] dark:bg-[#0e1319]">
              <Link
                href="/"
                role="tab"
                aria-selected={feed === "all"}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  feed === "all"
                    ? "bg-white text-[#111827] shadow-xs dark:bg-[#161e27] dark:text-[#f3f4f6]"
                    : "text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
                }`}
              >
                For everyone
              </Link>
              <Link
                href="/?feed=following"
                role="tab"
                aria-selected={feed === "following"}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  feed === "following"
                    ? "bg-white text-[#0f766e] shadow-xs dark:bg-[#161e27] dark:text-[#5eead4]"
                    : "text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
                }`}
              >
                Following
              </Link>
            </div>
            <span className="text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">
              {feed === "following"
                ? "Your followed authors"
                : mode === "neon"
                ? "Live community feed"
                : "Sample feed"}
            </span>
          </div>

          {feed === "following" && !session ? (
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
                  <Link href="/">
                    <Button variant="secondary" size="sm">Browse all posts</Button>
                  </Link>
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
              {hasMorePosts && nextCursor ? (
                <div className="flex items-center justify-center gap-3 pt-2">
                  {cursor ? (
                    <Link href={feed === "following" ? "/?feed=following" : "/"}>
                      <Button variant="ghost" size="sm">Back to latest</Button>
                    </Link>
                  ) : null}
                  <Link
                    href={`/?${feed === "following" ? "feed=following&" : ""}cursor=${encodeURIComponent(nextCursor)}`}
                  >
                    <Button variant="secondary" size="sm">
                      Load older posts
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              ) : cursor ? (
                <div className="pt-2 text-center">
                  <Link href={feed === "following" ? "/?feed=following" : "/"}>
                    <Button variant="ghost" size="sm">Back to latest</Button>
                  </Link>
                </div>
              ) : null}
            </div>
          )}
        </section>

        {/* Sticky right rail (works cleanly now that html/body use overflow-x: clip) */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <Card className="p-5">
            <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[#6b7280] dark:text-[#94a3b8]">
              On this page
            </h3>
            <dl className="mt-4 grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-3">
              <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-[#4b5563] dark:text-[#cbd5e1]">Total Editions</dt>
                <dd className="font-mono text-lg font-bold text-[#111827] tabular-nums dark:text-[#f3f4f6]">
                  {totalEditions}
                </dd>
              </div>
              <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-[#4b5563] dark:text-[#cbd5e1]">Suggested edits</dt>
                <dd className="font-mono text-lg font-bold text-[#111827] tabular-nums dark:text-[#f3f4f6]">
                  {totalPatches}
                </dd>
              </div>
              <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-[#4b5563] dark:text-[#cbd5e1]">Forks</dt>
                <dd className="font-mono text-lg font-bold text-[#111827] tabular-nums dark:text-[#f3f4f6]">
                  {totalForks}
                </dd>
              </div>
            </dl>
          </Card>

          {activeAuthors.length > 0 ? (
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[#6b7280] dark:text-[#94a3b8]">
                  Active Writers
                </h3>
                <Link
                  href="/search"
                  className="text-[11px] font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
                >
                  Explore
                </Link>
              </div>
              <ul className="mt-4 space-y-3">
                {activeAuthors.map((author) => (
                  <li key={author.handle}>
                    <Link
                      href={`/u/${author.handle}`}
                      className="flex items-center gap-3 rounded-xl p-1.5 -mx-1.5 transition-colors hover:bg-[#f3f4f6] dark:hover:bg-[#1a222d]"
                    >
                      {author.imageUrl ? (
                        <img
                          src={author.imageUrl}
                          alt={author.name}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-[#e5e7eb] dark:ring-[#2a3441]"
                        />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#99f6e4] bg-[#f0fdfa] text-xs font-bold text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e] dark:text-[#5eead4]">
                          {author.name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]">
                          {author.name}
                        </p>
                        <p className="truncate text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                          @{author.handle} · {author.postCount} {author.postCount === 1 ? "post" : "posts"}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card className="p-5 bg-[#f0fdfa]/60 border-[#99f6e4] dark:bg-[#042f2e]/40 dark:border-[#115e59]">
            <h3 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">
              Start your first living post
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
              Share a public guide, a followers-only update, or a private draft. Keep every earlier
              version readable.
            </p>
            <Link href="/write" className="mt-4 block">
              <Button size="sm" className="w-full">
                <PenIcon className="h-3.5 w-3.5" />
                Start writing
              </Button>
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
