import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicAppUrl } from "@branchink/core";
import { Badge, Card } from "@branchink/ui";
import { PostCard } from "@/components/PostCard";
import { ProfileEditor } from "@/components/ProfileEditor";
import { getAuthorProfile } from "@/lib/posts";
import { getCurrentWebSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const { profile } = await getAuthorProfile(handle);
  if (!profile) return { title: "Author not found" };
  const baseUrl = getPublicAppUrl();
  return {
    title: `${profile.name} (@${profile.handle})`,
    description: profile.bio || `Living posts authored by ${profile.name} on BranchInk.`,
    alternates: baseUrl ? { canonical: `${baseUrl}/u/${profile.handle}` } : undefined,
  };
}

export default async function AuthorProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const [{ profile, posts, mode }, session] = await Promise.all([
    getAuthorProfile(handle),
    getCurrentWebSession(),
  ]);

  if (!profile) notFound();

  const isOwnProfile = session?.handle === profile.handle;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 space-y-8">
      <Link href="/" className="text-xs font-medium text-[#52524e] hover:text-[#14181c]">
        ← Back to index
      </Link>

      <Card className="p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {profile.imageUrl ? (
              <img
                src={profile.imageUrl}
                alt={profile.name}
                className="h-16 w-16 rounded-full border border-[#e4e0d8] object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-[#c8dad6] bg-[#e8f0ee] text-xl font-bold text-[#134e4a]">
                {profile.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="bk-serif text-2xl font-bold text-[#14181c]">{profile.name}</h1>
                <Badge tone="neutral">@{profile.handle}</Badge>
              </div>
              <p className="mt-1 max-w-xl text-sm text-[#52524e]">
                {profile.bio || "Author on BranchInk publishing living, forkable posts."}
              </p>
            </div>
          </div>
          {mode === "demo" ? <Badge tone="ochre">Sample profile</Badge> : null}
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-[#e4e0d8] pt-5 sm:grid-cols-4">
          {[
            { label: "Living Posts", value: profile.stats.posts },
            { label: "Editions", value: profile.stats.editions },
            { label: "Co-authored Patches", value: profile.stats.coauthoredPatches },
            { label: "Forks Created", value: profile.stats.forksCreated },
          ].map((stat) => (
            <div key={stat.label}>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#73706a]">
                {stat.label}
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold text-[#14181c] tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      {isOwnProfile && mode === "neon" ? (
        <ProfileEditor
          initialName={profile.name}
          initialBio={profile.bio}
          initialImageUrl={profile.imageUrl}
        />
      ) : null}

      <section>
        <h2 className="mb-3 border-b border-[#14181c] pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#14181c]">
          Published Living Posts ({posts.length})
        </h2>
        {posts.length === 0 ? (
          <p className="text-sm text-[#73706a]">No published posts yet.</p>
        ) : (
          <div>
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
