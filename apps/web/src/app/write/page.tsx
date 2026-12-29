import { MarkdownEditor } from "@/components/MarkdownEditor";

export default function WritePage() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Write a Living Post</h1>
        <p className="mt-1 text-sm text-stone-600">
          Your post publishes as immutable Edition v1. Raw HTML is strictly escaped and snapshots record your Writing Trail.
        </p>
      </div>
      <MarkdownEditor />
    </div>
  );
}
