import { escapeHtml } from "@branchink/core";
import { listLivingPosts } from "@/lib/posts";

export const dynamic = "force-dynamic";

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const { posts } = await listLivingPosts();

  const items = posts
    .map((post) => {
      const latest = post.revisions.at(-1);
      if (!latest) return "";
      const link = `${baseUrl}/posts/${encodeURIComponent(post.slug)}`;
      const title = escapeHtml(`${latest.title} (v${post.editionCount})`);
      const description = escapeHtml(`${latest.summary} | Changelog: ${latest.changeNote}`);
      return `
    <item>
      <title>${title}</title>
      <link>${link}</link>
      <guid isPermaLink="false">${escapeHtml(post.id)}-v${post.editionCount}</guid>
      <description>${description}</description>
      <pubDate>${new Date(latest.createdAt).toUTCString()}</pubDate>
    </item>`;
    })
    .filter(Boolean)
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Branchink: Living, Forkable Posts</title>
    <link>${escapeHtml(baseUrl)}</link>
    <description>Versioned essays and technical guides that evolve with diffs and community patches.</description>
    <language>en</language>${items}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
    },
  });
}
