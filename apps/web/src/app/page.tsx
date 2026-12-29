import Link from "next/link";
import { Button, Card } from "@branchink/ui";
import { getAppLimits } from "@branchink/core";
import { HeroInteractiveDemo } from "@/components/HeroInteractiveDemo";
import { HomeFeedClient } from "@/components/HomeFeedClient";
import { ArrowRightIcon, GitBranchIcon, GitPullIcon, PenIcon } from "@/components/Icons";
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

  const totalEditions = posts.reduce((acc, p) => acc + p.editionCount, 0);
  const totalPatches = posts.reduce((acc, p) => acc + p.patchCount, 0);
  const totalForks = posts.reduce((acc, p) => acc + p.forkCount, 0);

  return (
    <div className="bk-container">
      {/* Full first-viewport showcase hero */}
      <div className="flex flex-col justify-between py-6 sm:py-8 lg:min-h-[calc(100svh-4rem)] lg:py-10 gap-8">
        <section className="bk-hero-grid rounded-2xl border border-[#e5e7eb]/70 px-4 py-6 sm:rounded-3xl sm:border-transparent sm:px-6 sm:py-8 md:px-7 md:py-10 lg:-mx-4 lg:px-8 grid flex-1 grid-cols-1 items-center gap-7 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)] lg:gap-12 dark:border-[#222c38]/70 dark:sm:border-transparent">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0f766e] dark:text-[#2dd4bf]">
              v1 · Living Editions
            </p>
            <h1 className="bk-serif mt-2.5 text-[clamp(2.2rem,5.2vw,3.9rem)] font-bold leading-[1.03] tracking-[-0.03em] text-[#111827] dark:text-[#f3f4f6]">
              Publish once.
              <span className="block text-[#0f766e] dark:text-[#2dd4bf]">Keep it true.</span>
            </h1>
            <p className="mt-4 max-w-[44ch] text-[15.5px] leading-relaxed text-[#4b5563] sm:text-[17px] dark:text-[#cbd5e1]">
              Static blogs go stale. BranchInk keeps posts alive with clear Editions, reader edits, and clean forks.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
              <Link href="/write" className="w-full sm:w-auto">
                <Button size="md" className="w-full sm:w-auto">
                  <PenIcon className="h-4 w-4" />
                  Write a post
                </Button>
              </Link>
              <Link
                href={posts[0]?.slug ? `/posts/${posts[0].slug}` : "/search"}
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

        {/* Compact hairline-divided 3-step explainer + scroll anchor */}
        <div className="space-y-5">
          <section
            aria-label="How BranchInk works"
            className="grid grid-cols-1 divide-y divide-[#e5e7eb] border-y border-[#e5e7eb] sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-[#222c38] dark:border-[#222c38]"
          >
            {[
              {
                step: "1",
                icon: PenIcon,
                title: "Versioned Editions",
                desc: "Update posts with a short changelog note while earlier versions stay readable.",
              },
              {
                step: "2",
                icon: GitPullIcon,
                title: "Reader suggestions",
                desc: "Merge paragraph fixes from readers and credit them as co-authors automatically.",
              },
              {
                step: "3",
                icon: GitBranchIcon,
                title: "Clean forks",
                desc: "Spin up your own take on any guide while linking directly back to the original.",
              },
            ].map(({ step, icon: Icon, title, desc }) => (
              <div
                key={step}
                className="flex items-start gap-3 py-4 sm:px-5 sm:first:pl-1 sm:last:pr-1"
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#0f766e] dark:text-[#2dd4bf]" />
                <div className="min-w-0">
                  <h2 className="text-xs font-bold text-[#111827] dark:text-[#f3f4f6]">
                    {title}
                  </h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#4b5563] dark:text-[#94a3b8]">
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6b7280] dark:text-[#94a3b8]">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono tabular-nums">
              <span>
                <strong className="text-[#111827] dark:text-[#f3f4f6]">{posts.length}</strong> living posts
              </span>
              <span>
                <strong className="text-[#111827] dark:text-[#f3f4f6]">{totalEditions}</strong> editions
              </span>
              <span>
                <strong className="text-[#111827] dark:text-[#f3f4f6]">{activeAuthors.length}</strong> active writers
              </span>
            </div>
            <a
              href="#feed"
              className="inline-flex items-center gap-1.5 font-semibold text-[#0f766e] transition-colors hover:text-[#0d625b] dark:text-[#2dd4bf] dark:hover:text-[#5eead4]"
            >
              Explore community feed
              <span aria-hidden="true">↓</span>
            </a>
          </div>
        </div>
      </div>

      {/* Below-the-fold community topics, feed & sidebar */}
      <div id="feed" className="scroll-mt-20 space-y-7 pt-6 sm:pt-10 border-t border-[#e5e7eb]/80 dark:border-[#222c38]/80">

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
        <HomeFeedClient
          initialPosts={posts}
          initialNextCursor={nextCursor}
          initialFeed={feed}
          mode={mode}
          isSignedIn={Boolean(session)}
        />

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
                          loading="lazy"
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
        </aside>
      </div>
      </div>
    </div>
  );
}
