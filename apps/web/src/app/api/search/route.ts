import { NextRequest, NextResponse } from "next/server";
import { getAppLimits } from "@branchink/core";
import { searchLivingPosts } from "@/lib/posts";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  const tag = (request.nextUrl.searchParams.get("tag") ?? "").trim();
  const limits = getAppLimits();

  const { posts, mode } = await searchLivingPosts(q, tag);
  const sliced = posts.slice(0, limits.searchResults);

  return NextResponse.json(
    {
      posts: sliced,
      hasMore: posts.length > limits.searchResults,
      mode,
    },
    { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } }
  );
}
