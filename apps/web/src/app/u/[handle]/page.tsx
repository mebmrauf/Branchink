import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getPublicAppUrl } from "@branchink/core";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { Badge, Card } from "@branchink/ui";
import { FollowButton } from "@/components/FollowButton";
import { ArrowLeftIcon } from "@/components/Icons";
import { PostCard } from "@/components/PostCard";
import { ProfileClient } from "@/components/ProfileClient";
import { ProfileEditor } from "@/components/ProfileEditor";
import { ProfileReadmeCard } from "@/components/ProfileReadmeCard";
import { SecuritySettings } from "@/components/SecuritySettings";
import { ShareButton } from "@/components/ShareButton";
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
    openGraph: {
      type: "profile",
      title: `${profile.name} (@${profile.handle}) | BranchInk`,
      description: profile.bio || `Read living posts by ${profile.name} on BranchInk.`,
      ...(baseUrl ? { url: `${baseUrl}/u/${profile.handle}` } : {}),
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: `${profile.name} on BranchInk` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${profile.name} (@${profile.handle}) | BranchInk`,
      description: profile.bio || `Read living posts by ${profile.name} on BranchInk.`,
      images: ["/og-image.png"],
    },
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
    <div className="bk-container py-[clamp(1.75rem,3vw,2.75rem)] space-y-6">
      <Link
        href="/"
        className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#4b5563] transition-colors hover:text-[#0f766e] dark:text-[#94a3b8] dark:hover:text-[#2dd4bf]"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        Back to Explore
      </Link>

      <Card className="p-6 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {profile.imageUrl ? (
              <img
                src={profile.imageUrl}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="h-20 w-20 shrink-0 rounded-full border-2 border-[#e5e7eb] object-cover dark:border-[#2a3441]"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-[#99f6e4] bg-[#f0fdfa] text-2xl font-bold text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e] dark:text-[#5eead4]">
                {profile.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="bk-serif text-2xl sm:text-3xl font-bold text-[#111827] dark:text-[#f3f4f6]">
                  {profile.name}
                </h1>
                <Badge tone="neutral">@{profile.handle}</Badge>
              </div>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
                {profile.bio || "Author on BranchInk sharing living, evolving posts."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ShareButton
              title={`${profile.name} (@${profile.handle}) on BranchInk`}
              text={profile.bio || "Read living, forkable posts."}
              path={`/u/${profile.handle}`}
            />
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
        </div>

        <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-[#f1f3f5] pt-5 sm:grid-cols-6 dark:border-[#1e2733]">
          {[
            { label: "Posts", value: profile.stats.posts },
            { label: "Editions", value: profile.stats.editions },
            { label: "Co-authored", value: profile.stats.coauthoredPatches },
            { label: "Forks", value: profile.stats.forksCreated },
            { label: "Followers", value: profile.stats.followers },
            { label: "Following", value: profile.stats.following },
          ].map((stat) => (
            <div key={stat.label}>
              <dd className="font-mono text-xl sm:text-2xl font-bold text-[#111827] tabular-nums dark:text-[#f3f4f6]">
                {stat.value}
              </dd>
              <dt className="mt-0.5 text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">
                {stat.label}
              </dt>
            </div>
          ))}
        </dl>
      </Card>

      <ProfileReadmeCard
        handle={profile.handle}
        isOwnProfile={isOwnProfile}
        canEdit={isOwnProfile && mode === "neon"}
        initialMd={profile.readmeMd}
        initialHtml={profile.readmeHtml}
      />

      <ProfileClient
        isOwnProfile={isOwnProfile && mode === "neon"}
        canEdit={Boolean(isOwnProfile && mode === "neon" && ownAccount)}
        postCount={posts.length}
        bookmarkCount={bookmarkedPosts.length}
        postsContent={posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
        bookmarksContent={bookmarkedPosts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
        settingsContent={
          ownAccount ? (
            <div className="space-y-5">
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
              <SecuritySettings />
            </div>
          ) : null
        }
      />
    </div>
  );
}
