import { notFound } from "next/navigation";
import { PostReader } from "@/components/PostReader";
import { getLivingPostBySlug } from "@/lib/posts";
import { getCurrentWebSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PostDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [{ post, mode }, session] = await Promise.all([
    getLivingPostBySlug(slug),
    getCurrentWebSession(),
  ]);

  if (!post) notFound();

  return (
    <PostReader
      post={post}
      currentUserHandle={session?.handle ?? null}
      isDemo={mode === "demo"}
    />
  );
}
