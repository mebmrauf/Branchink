import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getPublicAppUrl } from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { Badge, Card } from "@branchink/ui";
import { FollowButton } from "@/components/FollowButton";
import { PostCard } from "@/components/PostCard";
import { ProfileEditor } from "@/components/ProfileEditor";
import { getAuthorProfile, listBookmarkedPostsForUser } from "@/lib/posts";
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
  const session = await getCurrentWebSession();
  const { profile, posts, mode } = await getAuthorProfile(handle, session?.sub);

  if (!profile) notFound();

  const isOwnProfile = session?.handle === profile.handle;
  const bookmarkedPosts =
    isOwnProfile && session && mode === "neon"
      ? await listBookmarkedPostsForUser(session.sub)
      : [];
  let ownAccount: { email: string; pendingEmail: string | null; emailVerified: boolean; hasPassword: boolean } | null = null;
  if (isOwnProfile && session && mode === "neon" && isDatabaseConfigured()) {
    const db = getDb();
    const [row] = await db
      .select({
        email: users.email,
        pendingEmail: users.pendingEmail,
        emailVerified: users.emailVerified,
        passwordHash: users.passwordHash,
      })
      .from(users)
      .where(eq(users.id, session.sub))
      .limit(1);
    if (row) {
      ownAccount = {
        email: row.email,
        pendingEmail: row.pendingEmail,
        emailVerified: row.emailVerified,
        hasPassword: Boolean(row.passwordHash),
      };
    }
  }

  return (
    <div className="bk-container py-[clamp(1.75rem,3vw,2.75rem)] space-y-8">
      <Link href="/" className="text-xs font-medium text-[#52524e] hover:text-[#14181c] dark:text-[#9aa4ae] dark:hover:text-[#f7f5f0]">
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
                <h1 className="bk-serif text-2xl font-bold text-[#14181c] dark:text-[#f7f5f0]">{profile.name}</h1>
                <Badge tone="neutral">@{profile.handle}</Badge>
              </div>
              <p className="mt-1 max-w-xl text-sm text-[#52524e] dark:text-[#c5ccd4]">
                {profile.bio || "Author on BranchInk publishing living, forkable posts."}
              </p>
            </div>
          </div>
          {mode === "demo" ? (
            <Badge tone="ochre">Sample profile</Badge>
          ) : !isOwnProfile ? (
            <FollowButton
              handle={profile.handle}
              initialFollowing={Boolean(profile.viewerIsFollowing)}
              isSignedIn={Boolean(session)}
            />
          ) : null}
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-[#e4e0d8] pt-5 sm:grid-cols-3 lg:grid-cols-6 dark:border-[#252e38]">
          {[
            { label: "Living Posts", value: profile.stats.posts },
            { label: "Editions", value: profile.stats.editions },
            { label: "Co-authored", value: profile.stats.coauthoredPatches },
            { label: "Forks", value: profile.stats.forksCreated },
            { label: "Followers", value: profile.stats.followers },
            { label: "Following", value: profile.stats.following },
          ].map((stat) => (
            <div key={stat.label}>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#73706a] dark:text-[#9aa4ae]">
                {stat.label}
              </dt>
              <dd className="mt-1 font-mono text-2xl font-bold text-[#14181c] tabular-nums dark:text-[#f7f5f0]">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      {isOwnProfile && mode === "neon" && ownAccount ? (
        <ProfileEditor
          initialName={profile.name}
          initialHandle={profile.handle}
          initialEmail={ownAccount.email}
          initialPendingEmail={ownAccount.pendingEmail}
          emailVerified={ownAccount.emailVerified}
          hasPassword={ownAccount.hasPassword}
          initialBio={profile.bio}
          initialImageUrl={profile.imageUrl}
        />
      ) : null}

      <section>
        <h2 className="mb-3 border-b border-[#14181c] pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#14181c] dark:border-[#2f3a47] dark:text-[#e7e5e0]">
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

      {isOwnProfile && mode === "neon" ? (
        <section>
          <h2 className="mb-3 border-b border-[#14181c] pb-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#14181c] dark:border-[#2f3a47] dark:text-[#e7e5e0]">
            Saved Bookmarks ({bookmarkedPosts.length})
          </h2>
          {bookmarkedPosts.length === 0 ? (
            <p className="text-sm text-[#73706a] dark:text-[#9aa4ae]">
              No bookmarked posts yet. Save any living post while reading to find it here.
            </p>
          ) : (
            <div>
              {bookmarkedPosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
