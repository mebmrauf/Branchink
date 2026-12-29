import { getPublicAppUrl } from "@branchink/core";
import { listLivingPosts } from "@/lib/posts";

export const dynamic = "force-dynamic";

export async function GET() {
  const baseUrl = getPublicAppUrl();
  const { posts } = await listLivingPosts();

  const lines = [
    "# BranchInk",
    "",
    "> Living, forkable posts: Git-style evolution for human writing, without GitHub's friction.",
    "",
    "## Recent Living Posts",
    ...posts.map((post) => {
      const latest = post.revisions.at(-1);
      if (!latest) return "";
      return `- [${latest.title} (v${post.editionCount})](${baseUrl}/posts/${post.slug}/md): ${latest.summary}`;
    }).filter(Boolean),
    "",
    "## Feeds & Endpoints",
    `- RSS Feed: ${baseUrl}/feed.xml`,
    `- Sitemap: ${baseUrl}/sitemap.xml`,
    `- Raw Markdown per post: ${baseUrl}/posts/<slug>/md (add ?v=<edition> for historical editions)`,
  ];

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
    },
  });
}
