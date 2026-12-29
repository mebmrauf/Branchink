import Link from "next/link";
import { Badge, Button } from "@branchink/ui";
import { PostCard } from "@/components/PostCard";
import { listLivingPosts } from "@/lib/posts";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { posts, mode } = await listLivingPosts();

  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <section className="max-w-2xl">
        <Badge tone="emerald">Git-style writing, zero GitHub friction</Badge>
        <h1 className="mt-4 text-4xl sm:text-5xl font-bold tracking-tight text-stone-900 leading-[1.08]">
          Living posts that evolve, stay accurate, and welcome patches.
        </h1>
        <p className="mt-4 text-base leading-relaxed text-stone-600">
          Every post on Branchink tracks its Editions with readable diffs, accepts paragraph-anchored
          community patches with co-author credit, and forks cleanly with lineage.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/write">
            <Button size="md">Start a living post</Button>
          </Link>
          <Link href="/posts/neon-postgres-cloudflare-workers-notes">
            <Button variant="secondary" size="md">See Edition diff demo</Button>
          </Link>
        </div>
      </section>

      {mode === "demo" ? (
        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
          <strong>Live Preview Mode:</strong> Showing sample living posts so you can explore Editions, diffs,
          and lineage right now. Add your Neon Singapore <code className="font-mono">DATABASE_URL</code> to{" "}
          <code className="font-mono">.env</code> and run <code className="font-mono">npm run db:push</code> to switch to live Postgres.
        </div>
      ) : null}

      <section className="mt-10 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500">
            Recent Living Posts
          </h2>
          <span className="text-xs text-stone-400">
            {mode === "neon" ? "Neon PostgreSQL (ap-southeast-1)" : "Sample Dataset"}
          </span>
        </div>

        {posts.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
            No living posts published yet. Be the first to publish Edition v1.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
