import Link from "next/link";
import { Badge, Button, Card } from "@branchink/ui";
import { PostCard } from "@/components/PostCard";
import { getAppLimits } from "@branchink/core";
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
    <div className="bk-container py-[clamp(1.75rem,3vw,3rem)]">
      {/* Modern editorial two-column masthead */}
      <section className="grid grid-cols-1 items-center gap-8 border-b border-[#e4e0d8] pb-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-12 dark:border-[#252e38]">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-[#c8dad6] bg-[#e8f0ee] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#134e4a] dark:border-[#134e4a] dark:bg-[#0f2927] dark:text-[#99f6e4]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#134e4a] dark:bg-[#2dd4bf]" />
            Git-style writing, zero friction
          </p>
          <h1 className="bk-serif mt-4 text-[clamp(2.05rem,4.4vw,3.35rem)] font-bold leading-[1.06] tracking-[-0.025em] text-[#14181c] dark:text-[#f7f5f0]">
            Writing that evolves instead of rotting.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] sm:text-base leading-relaxed text-[#52524e] dark:text-[#c5ccd4]">
            BranchInk treats every post like a living document: immutable Editions with readable
            diffs, paragraph-anchored community patches with co-author credit, and clean forks that
            preserve lineage.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
            <Link href="/write" className="w-full sm:w-auto">
              <Button size="md" className="w-full sm:w-auto">Start a living post</Button>
            </Link>
            <Link href="/posts/neon-postgres-cloudflare-workers-notes" className="w-full sm:w-auto">
              <Button variant="secondary" size="md" className="w-full sm:w-auto">Inspect live Edition diff</Button>
            </Link>
          </div>
        </div>

        {/* Architectural product thesis preview card (no fake gradients or blobs) */}
        <Card className="hidden lg:block overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#e4e0d8] bg-[#efece6]/70 px-4 py-2.5 text-[11px] dark:border-[#252e38] dark:bg-[#101418]">
            <span className="font-mono font-semibold text-[#14181c] dark:text-[#f7f5f0]">evolution.diff</span>
            <span className="font-mono tabular-nums">
              <span className="text-[#14532d] dark:text-[#86efac]">+5</span>{" "}
              <span className="text-[#881337] dark:text-[#fda4af]">-1</span>
            </span>
          </div>
          <div className="p-4 space-y-3 text-xs">
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center pt-0.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#134e4a] dark:bg-[#2dd4bf]" />
                <span className="mt-1 h-7 w-px bg-[#d6d1c7] dark:bg-[#2f3a47]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge tone="pine">v3</Badge>
                  <span className="font-semibold text-[#14181c] dark:text-[#f7f5f0]">Merged @tania&apos;s patch</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#73706a] dark:text-[#9aa4ae]">Clarified Workers Placement vs Hyperdrive</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center pt-0.5">
                <span className="h-2.5 w-2.5 rounded-full border-2 border-[#9a3412] bg-[#fdf4e7] dark:border-[#fbbf24] dark:bg-[#271709]" />
                <span className="mt-1 h-7 w-px bg-[#d6d1c7] dark:bg-[#2f3a47]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge tone="ochre">v2</Badge>
                  <span className="font-semibold text-[#14181c] dark:text-[#f7f5f0]">Correction logged</span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#73706a] dark:text-[#9aa4ae]">Switched to request-scoped database client</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center pt-0.5">
                <span className="h-2.5 w-2.5 rounded-full border-2 border-[#73706a] bg-white dark:bg-[#171d23]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">v1</Badge>
                  <span className="font-semibold text-[#14181c] dark:text-[#f7f5f0]">Initial edition published</span>
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-[#73706a] dark:text-[#9aa4ae]">sha:a1b2c3d4e5 · 4 sessions</p>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-[#e4e0d8] bg-[#f7f5f0] px-4 py-2 text-[11px] text-[#52524e] dark:border-[#252e38] dark:bg-[#101418] dark:text-[#9aa4ae]">
            <span>Permanent Edition URLs</span>
            <span className="font-mono text-[#134e4a] dark:text-[#2dd4bf]">1 fork lineage</span>
          </div>
        </Card>
      </section>

      {/* Bounded topic discovery bar (hard-capped at top 8 tags) */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#73706a] dark:text-[#9aa4ae]">
          Top topics
        </span>
        <Link
          href="/"
          className="rounded-full border border-[#134e4a] bg-[#134e4a] px-3 py-1 text-xs font-medium text-[#f7f5f0] dark:border-[#0f766e] dark:bg-[#0f766e]"
        >
          All
        </Link>
        {topTags.map((tag) => (
          <Link
            key={tag.name}
            href={`/search?tag=${encodeURIComponent(tag.name)}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e4e0d8] bg-white px-3 py-1 text-xs font-medium text-[#52524e] transition-colors hover:border-[#134e4a] hover:text-[#134e4a] dark:border-[#2f3a47] dark:bg-[#171d23] dark:text-[#c5ccd4] dark:hover:border-[#2dd4bf] dark:hover:text-[#2dd4bf]"
          >
            <span>#{tag.name}</span>
            <span className="font-mono text-[10px] text-[#73706a] tabular-nums dark:text-[#9aa4ae]">{tag.count}</span>
          </Link>
        ))}
        <Link
          href="/search"
          className="px-2 py-1 text-xs font-medium text-[#134e4a] hover:underline dark:text-[#2dd4bf]"
        >
          All topics →
        </Link>
      </div>

      {mode === "demo" ? (
        <div className="mt-6 rounded-lg border border-[#efd6b0] bg-[#fdf4e7] px-4 py-3 text-xs leading-relaxed text-[#9a3412]">
          <strong>Preview mode active.</strong> Showing read-only sample posts.
        </div>
      ) : null}

      {/* Main feed + editorial rail */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
        <section className="min-w-0">
          <div className="mb-4 flex items-center justify-between border-b border-[#14181c] pb-2 dark:border-[#2f3a47]">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14181c] dark:text-[#f7f5f0]">
              Recent Editions
            </h2>
            <span className="font-mono text-[11px] text-[#73706a] dark:text-[#9aa4ae]">
              {mode === "neon" ? "Live index" : "Sample index"}
            </span>
          </div>

          {posts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#c6c0b4] bg-white p-10 text-center dark:border-[#2f3a47] dark:bg-[#171d23]">
              <h3 className="bk-serif text-xl font-bold text-[#14181c] dark:text-[#f7f5f0]">No living posts yet.</h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#52524e] dark:text-[#c5ccd4]">
                Create an account and publish the first Edition v1. Every edit after that stays
                transparent, diffable, and open to community patches.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Link href="/auth">
                  <Button variant="secondary" size="sm">Create account</Button>
                </Link>
                <Link href="/write">
                  <Button size="sm">Write first post</Button>
                </Link>
              </div>
            </div>
          ) : (
            <div>
              {posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
              {hasMorePosts && nextCursor ? (
                <div className="mt-6 flex items-center justify-center gap-3">
                  {cursor ? (
                    <Link href="/">
                      <Button variant="ghost" size="sm">← Latest</Button>
                    </Link>
                  ) : null}
                  <Link href={`/?cursor=${encodeURIComponent(nextCursor)}`}>
                    <Button variant="secondary" size="sm">Older editions →</Button>
                  </Link>
                </div>
              ) : cursor ? (
                <div className="mt-6 text-center">
                  <Link href="/">
                    <Button variant="ghost" size="sm">← Back to latest</Button>
                  </Link>
                </div>
              ) : null}
            </div>
          )}
        </section>

        <aside className="space-y-6 lg:border-l lg:border-[#e4e0d8] lg:pl-8 dark:lg:border-[#252e38]">
          <div className="border-b border-[#e4e0d8] pb-5 dark:border-[#252e38]">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#73706a] dark:text-[#9aa4ae]">
              Index Snapshot
            </h3>
            <dl className="mt-3 grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-2.5">
              <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-[#52524e] dark:text-[#c5ccd4]">Editions</dt>
                <dd className="font-mono text-lg font-semibold text-[#14181c] tabular-nums dark:text-[#f7f5f0]">{totalEditions}</dd>
              </div>
              <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-[#52524e] dark:text-[#c5ccd4]">Patches</dt>
                <dd className="font-mono text-lg font-semibold text-[#14181c] tabular-nums dark:text-[#f7f5f0]">{totalPatches}</dd>
              </div>
              <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-[#52524e] dark:text-[#c5ccd4]">Forks</dt>
                <dd className="font-mono text-lg font-semibold text-[#14181c] tabular-nums dark:text-[#f7f5f0]">{totalForks}</dd>
              </div>
            </dl>
          </div>

          <div className="border-b border-[#e4e0d8] pb-5 dark:border-[#252e38]">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#73706a] dark:text-[#9aa4ae]">
              Why Writers Switch
            </h3>
            <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#52524e] dark:text-[#c5ccd4]">
              <li><strong className="text-[#14181c] dark:text-[#f7f5f0]">1. No silent edits.</strong> Readers inspect changelogs and line diffs between Editions.</li>
              <li><strong className="text-[#14181c] dark:text-[#f7f5f0]">2. Fixes earn credit.</strong> Accepted patches add contributors automatically.</li>
              <li><strong className="text-[#14181c] dark:text-[#f7f5f0]">3. Honest craft.</strong> Writing Trail highlights real drafting sessions.</li>
            </ol>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#73706a] dark:text-[#9aa4ae]">
              Open &amp; Verifiable
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#52524e] dark:text-[#c5ccd4]">
              Every published Edition carries a content fingerprint, stays readable in plain Markdown, and keeps its full revision history.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
