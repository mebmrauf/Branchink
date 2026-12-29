import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicAppUrl } from "@branchink/core";
import { PostReader } from "@/components/PostReader";
import { getLivingPostBySlug } from "@/lib/posts";
import { getCurrentWebSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const session = await getCurrentWebSession();
  const { post } = await getLivingPostBySlug(slug, session?.sub);
  if (!post) return { title: "Post not found" };
  const latest = post.revisions.at(-1);
  if (!latest) return { title: "Post not found" };
  const isPrivateOrFollowers =
    (post.visibility && post.visibility !== "public") || post.status !== "published";

  const baseUrl = getPublicAppUrl();
  const canonicalUrl = baseUrl ? `${baseUrl}/posts/${post.slug}` : `/posts/${post.slug}`;

  return {
    title: latest.title,
    description: latest.summary,
    keywords: post.tags,
    authors: [{ name: post.authorName }],
    alternates: { canonical: canonicalUrl },
    ...(isPrivateOrFollowers ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: "article",
      title: latest.title,
      description: latest.summary,
      url: canonicalUrl,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.authorName],
      tags: post.tags,
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: latest.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: latest.title,
      description: latest.summary,
      images: ["/og-image.png"],
    },
  };
}

export default async function PostDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await getCurrentWebSession();
  const { post, mode } = await getLivingPostBySlug(slug, session?.sub);

  if (!post) notFound();

  const latest = post.revisions.at(-1);
  const baseUrl = getPublicAppUrl();
  const jsonLd = latest
    ? {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: latest.title,
        description: latest.summary,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
        version: `v${post.editionCount}`,
        author: {
          "@type": "Person",
          name: post.authorName,
          ...(baseUrl ? { url: `${baseUrl}/u/${post.authorHandle}` } : {}),
        },
        publisher: {
          "@type": "Organization",
          name: "BranchInk",
        },
        ...(baseUrl ? { mainEntityOfPage: `${baseUrl}/posts/${post.slug}` } : {}),
        keywords: post.tags.join(", "),
      }
    : null;

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      ) : null}
      <PostReader
        post={post}
        currentUserHandle={session?.handle ?? null}
        isDemo={mode === "demo"}
      />
    </>
  );
}
