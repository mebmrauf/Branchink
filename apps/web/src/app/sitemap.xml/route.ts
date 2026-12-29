import { escapeHtml, getPublicAppUrl } from "@branchink/core";
import { listLivingPosts } from "@/lib/posts";

export const dynamic = "force-dynamic";

export async function GET() {
  const baseUrl = getPublicAppUrl() || "https://branchink.bmrauf.me";
  const { posts } = await listLivingPosts({ limit: 30 });
  const uniqueHandles = Array.from(new Set(posts.map((p) => p.authorHandle)));

  const entries: string[] = [
    `<url><loc>${escapeHtml(`${baseUrl}/`)}</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
    `<url><loc>${escapeHtml(`${baseUrl}/search`)}</loc><changefreq>daily</changefreq><priority>0.7</priority></url>`,
    ...posts.map(
      (post) =>
        `<url><loc>${escapeHtml(`${baseUrl}/posts/${post.slug}`)}</loc><lastmod>${new Date(post.updatedAt).toISOString()}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>`
    ),
    ...uniqueHandles.map(
      (handle) =>
        `<url><loc>${escapeHtml(`${baseUrl}/u/${handle}`)}</loc><changefreq>weekly</changefreq><priority>0.6</priority></url>`
    ),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
