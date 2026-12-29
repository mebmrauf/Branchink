import { NextRequest } from "next/server";
import { getLivingPostBySlug } from "@/lib/posts";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const { post } = await getLivingPostBySlug(slug);
  if (!post) {
    return new Response("Post not found.\n", { status: 404 });
  }

  const versionParam = request.nextUrl.searchParams.get("v");
  const requestedNum = versionParam ? Number.parseInt(versionParam, 10) : null;
  const revision = requestedNum
    ? post.revisions.find((r) => r.editionNumber === requestedNum)
    : post.revisions.at(-1);

  if (!revision) {
    return new Response("Edition not found.\n", { status: 404 });
  }

  const frontmatter = [
    "---",
    `title: "${revision.title.replace(/"/g, '\\"')}"`,
    `author: "@${post.authorHandle}"`,
    `edition: v${revision.editionNumber}`,
    `sha256: "${revision.contentSha256}"`,
    `updated: "${revision.createdAt}"`,
    `changelog: "${revision.changeNote.replace(/"/g, '\\"')}"`,
    "---",
    "",
    revision.contentMd,
    "",
  ].join("\n");

  const isHistorical = requestedNum !== null && requestedNum < post.editionCount;

  return new Response(frontmatter, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": isHistorical
        ? "public, max-age=31536000, immutable"
        : "public, max-age=300, stale-while-revalidate=600",
    },
  });
}
