import type { MetadataRoute } from "next";
import { getPublicAppUrl } from "@branchink/core";
import { listLivingPosts } from "@/lib/posts";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getPublicAppUrl();
  const { posts } = await listLivingPosts();
  const uniqueHandles = Array.from(new Set(posts.map((p) => p.authorHandle)));

  return [
    { url: `${baseUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/search`, changeFrequency: "daily", priority: 0.7 },
    ...posts.map((post) => ({
      url: `${baseUrl}/posts/${post.slug}`,
      lastModified: new Date(post.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...uniqueHandles.map((handle) => ({
      url: `${baseUrl}/u/${handle}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
