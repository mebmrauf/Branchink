import type { Metadata } from "next";
import { MarkdownEditor } from "@/components/MarkdownEditor";

export const metadata: Metadata = {
  title: "Write a Living Post",
  robots: { index: false, follow: false },
};

export default function WritePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6">
        <h1 className="bk-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#14181c] dark:text-[#f7f5f0]">
          Write a Living Post
        </h1>
        <p className="mt-1 text-sm text-[#52524e] dark:text-[#9aa4ae]">
          Publish as Edition v1 and track how your writing evolves over time.
        </p>
      </div>
      <MarkdownEditor />
    </div>
  );
}
