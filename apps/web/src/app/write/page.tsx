import { MarkdownEditor } from "@/components/MarkdownEditor";

export default function WritePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6">
        <h1 className="bk-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#14181c]">
          Write a Living Post
        </h1>
        <p className="mt-1 text-sm text-[#52524e]">
          Publishes as immutable Edition v1. Raw HTML is strictly escaped and snapshots record your Writing Trail.
        </p>
      </div>
      <MarkdownEditor />
    </div>
  );
}
