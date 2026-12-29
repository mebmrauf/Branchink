"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { renderSafeMarkdownHtml } from "@branchink/core/markdown";
import { Badge, Button, Card } from "@branchink/ui";

export function MarkdownEditor() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [tags, setTags] = useState("nextjs, postgres, cloudflare");
  const [freshness, setFreshness] = useState("Next.js 16, Neon Postgres");
  const [contentMd, setContentMd] = useState(
    `# Start with the honest problem\n\nExplain what broke, what you tried first, and what finally clicked.\n\n## Key Takeaway\n\n- Keep tutorials versioned.\n- Welcome community patches instead of burying fixes in comments.`
  );
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [snapshots, setSnapshots] = useState(1);
  const [minutes, setMinutes] = useState(1);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const startedAt = useRef(Date.now());
  const lastContentLen = useRef(contentMd.length);

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.max(1, Math.round((Date.now() - startedAt.current) / 60_000));
      setMinutes(elapsed);
      if (Math.abs(contentMd.length - lastContentLen.current) >= 40) {
        lastContentLen.current = contentMd.length;
        setSnapshots((n) => n + 1);
      }
    }, 10_000);
    return () => clearInterval(interval);
  }, [contentMd.length]);

  const previewHtml = useMemo(() => renderSafeMarkdownHtml(contentMd), [contentMd]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);

    const res = await fetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        summary,
        contentMd,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        freshnessStack: freshness.split(",").map((t) => t.trim()).filter(Boolean),
        writingSessions: 1,
        writingMinutes: minutes,
        snapshotCount: snapshots,
      }),
    });
    const data = (await res.json()) as { slug?: string; error?: string };
    setBusy(false);

    if (!res.ok) {
      setMessage(data.error ?? "Failed to publish post.");
      return;
    }
    if (data.slug) router.push(`/posts/${data.slug}`);
  }

  return (
    <form onSubmit={handlePublish} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge tone="emerald">Edition v1</Badge>
          <span className="text-xs text-stone-500">
            Writing Trail: <strong>{snapshots}</strong> snapshots · <strong>{minutes}m</strong> active
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant={tab === "write" ? "secondary" : "ghost"} size="sm" onClick={() => setTab("write")}>
            Write
          </Button>
          <Button variant={tab === "preview" ? "secondary" : "ghost"} size="sm" onClick={() => setTab("preview")}>
            Safe Preview
          </Button>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? "Publishing..." : "Publish Edition v1"}
          </Button>
        </div>
      </div>

      {message ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {message}
        </div>
      ) : null}

      <Card className="p-6 space-y-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title of your living post..."
          required
          className="w-full text-2xl font-bold tracking-tight text-stone-900 placeholder:text-stone-400 focus:outline-none"
        />
        <input
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="One-sentence summary (shown in the feed and diffs)..."
          required
          className="w-full border-b border-stone-200 pb-3 text-sm text-stone-700 placeholder:text-stone-400 focus:border-teal-600 focus:outline-none"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-stone-600">Tags (comma-separated)</span>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-teal-600 focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-stone-600">Freshness Stamp (stack tested on)</span>
            <input
              value={freshness}
              onChange={(e) => setFreshness(e.target.value)}
              className="w-full rounded-lg border border-stone-200 px-3 py-2 focus:border-teal-600 focus:outline-none"
            />
          </label>
        </div>

        {tab === "write" ? (
          <textarea
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            rows={16}
            required
            className="w-full rounded-xl border border-stone-200 bg-stone-50/50 p-4 font-mono text-sm leading-relaxed text-stone-800 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        ) : (
          <div
            className="bk-prose min-h-[320px] rounded-xl border border-stone-200 bg-white p-5"
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        )}
      </Card>
    </form>
  );
}
