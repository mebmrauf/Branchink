import Link from "next/link";
import { Button } from "@branchink/ui";
import { PostCard } from "@/components/PostCard";
import { listLivingPosts } from "@/lib/posts";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { posts, mode } = await listLivingPosts();

  const totalEditions = posts.reduce((acc, p) => acc + p.editionCount, 0);
  const totalPatches = posts.reduce((acc, p) => acc + p.patchCount, 0);
  const totalForks = posts.reduce((acc, p) => acc + p.forkCount, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Masthead */}
      <section className="border-b border-[#e4e0d8] pb-8 sm:pb-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#134e4a]">
          Editorial Version Control
        </p>
        <h1 className="bk-serif mt-3 max-w-3xl text-[clamp(2rem,4.5vw,3.4rem)] font-bold leading-[1.08] tracking-[-0.025em] text-[#14181c]">
          Living posts that evolve, stay accurate, and credit every fix.
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] sm:text-base leading-relaxed text-[#52524e]">
          Normal blog posts freeze in time and rot. On Branchink, every essay keeps immutable
          Editions with readable diffs, accepts paragraph-anchored community patches, and forks cleanly
          with lineage.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
          <Link href="/write" className="w-full sm:w-auto">
            <Button size="md" className="w-full sm:w-auto">Start a living post</Button>
          </Link>
          <Link href="/posts/neon-postgres-cloudflare-workers-notes" className="w-full sm:w-auto">
            <Button variant="secondary" size="md" className="w-full sm:w-auto">Inspect Edition v2 to v3 diff</Button>
          </Link>
        </div>
      </section>

      {mode === "demo" ? (
        <div className="mt-6 rounded-lg border border-[#efd6b0] bg-[#fdf4e7] px-4 py-3 text-xs leading-relaxed text-[#9a3412]">
          <strong>Preview dataset active.</strong> You can browse Editions, visual diffs, patches, and
          fork lineage right now. Add your Neon Singapore <code className="font-mono">DATABASE_URL</code> to{" "}
          <code className="font-mono">.env</code> and run <code className="font-mono">npm run db:push</code> to switch to live Postgres.
        </div>
      ) : null}

      {/* Two-column editorial grid */}
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-12">
        <section className="min-w-0">
          <div className="mb-4 flex items-center justify-between border-b border-[#14181c] pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#14181c]">
              Recent Editions
            </h2>
            <span className="font-mono text-[11px] text-[#73706a]">
              {mode === "neon" ? "Neon ap-southeast-1" : "Sample index"}
            </span>
          </div>

          {posts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#c6c0b4] bg-white p-8 text-center">
              <p className="text-sm font-medium text-[#14181c]">No living posts published yet.</p>
              <p className="mt-1 text-xs text-[#73706a]">Publish your first Edition v1 to start the index.</p>
              <div className="mt-4">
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
            </div>
          )}
        </section>

        {/* Quiet right rail */}
        <aside className="space-y-6 lg:border-l lg:border-[#e4e0d8] lg:pl-8">
          <div className="border-b border-[#e4e0d8] pb-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#73706a]">
              Index Snapshot
            </h3>
            <dl className="mt-3 grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-2.5">
              <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-[#52524e]">Editions</dt>
                <dd className="font-mono text-lg font-semibold text-[#14181c] tabular-nums">{totalEditions}</dd>
              </div>
              <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-[#52524e]">Patches</dt>
                <dd className="font-mono text-lg font-semibold text-[#14181c] tabular-nums">{totalPatches}</dd>
              </div>
              <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
                <dt className="text-xs text-[#52524e]">Forks</dt>
                <dd className="font-mono text-lg font-semibold text-[#14181c] tabular-nums">{totalForks}</dd>
              </div>
            </dl>
          </div>

          <div className="border-b border-[#e4e0d8] pb-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#73706a]">
              How It Works
            </h3>
            <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#52524e]">
              <li><strong className="text-[#14181c]">1. Publish v1.</strong> Markdown is safely escaped and stamped with a SHA-256 hash.</li>
              <li><strong className="text-[#14181c]">2. Iterate publicly.</strong> Updates add Edition v2 with a required changelog note.</li>
              <li><strong className="text-[#14181c]">3. Merge fixes.</strong> Readers propose paragraph patches and earn co-author credit.</li>
            </ol>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#73706a]">
              Core Architecture
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#52524e]">
              Next.js 16 App Router, Neon PostgreSQL (Singapore), Cloudflare Workers, and an isolated Admin origin.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
