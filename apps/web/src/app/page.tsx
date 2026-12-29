import Link from "next/link";
import { Button, Card } from "@branchink/ui";
import { getAppLimits } from "@branchink/core";
import { HeroInteractiveDemo } from "@/components/HeroInteractiveDemo";
import { ArrowRightIcon, GitBranchIcon, GitPullIcon, PenIcon } from "@/components/Icons";
import { PostCard } from "@/components/PostCard";
import { listLivingPosts, listTopTags } from "@/lib/posts";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { cursor } = await searchParams;
  const limits = getAppLimits();
  const [{ posts, nextCursor, mode }, topTags] = await Promise.all([
    listLivingPosts({ cursor, limit: limits.homePosts }),
    listTopTags(limits.homeTopics),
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

      {/* Main feed + sidebar */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:gap-10 items-start">
        <section className="min-w-0 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-[#111827] dark:text-[#f3f4f6]">
              Latest Posts
            </h2>
            <span className="text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">
              {mode === "neon" ? "Live community feed" : "Sample feed"}
            </span>
          </div>

          {posts.length === 0 ? (
            <Card className="border-dashed p-10 text-center">
              <h3 className="bk-serif text-xl font-bold text-[#111827] dark:text-[#f3f4f6]">
                No posts published yet
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4b5563] dark:text-[#94a3b8]">
                Create a free account and publish your first Edition. Every future update stays
                clear, readable, and open to community feedback.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Link href="/auth">
                  <Button variant="secondary" size="sm">Create account</Button>
                </Link>
                <Link href="/write">
                  <Button size="sm">Write first post</Button>
                </Link>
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
                    <Link href="/">
                      <Button variant="ghost" size="sm">Back to latest</Button>
                    </Link>
                  ) : null}
                  <Link href={`/?cursor=${encodeURIComponent(nextCursor)}`}>
                    <Button variant="secondary" size="sm">
                      Load older posts
                      <ArrowRightIcon className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              ) : cursor ? (
                <div className="pt-2 text-center">
                  <Link href="/">
                    <Button variant="ghost" size="sm">Back to latest</Button>
                  </Link>
                </div>
              ) : null}
            </div>
          )}
        </section>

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

          <Card className="p-5 bg-[#f0fdfa]/60 border-[#99f6e4] dark:bg-[#042f2e]/40 dark:border-[#115e59]">
            <h3 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">
              Start your first living post
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
              Share a guide, project note, or tutorial. Update it cleanly as tools change, and keep
              every earlier version readable.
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
