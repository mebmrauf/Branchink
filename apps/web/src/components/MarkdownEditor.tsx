"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { renderSafeMarkdownHtml } from "@branchink/core/markdown";
import { Badge, Button, Card } from "@branchink/ui";

export function MarkdownEditor() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [tags, setTags] = useState("");
  const [freshness, setFreshness] = useState("");
  const [visibility, setVisibility] = useState<"public" | "followers" | "private">("public");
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

  async function handleImageUpload(file: File) {
    setBusy(true);
    setMessage("Uploading image...");
    const sigRes = await fetch("/api/uploads/cloudinary", { method: "POST" });
    const sig = (await sigRes.json()) as {
      error?: string;
      uploadUrl?: string;
      apiKey?: string;
      timestamp?: number;
      folder?: string;
      allowedFormats?: string;
      signature?: string;
      maxBytes?: number;
    };
    if (!sigRes.ok || !sig.uploadUrl || !sig.signature) {
      setBusy(false);
      setMessage(sig.error ?? "Image upload unavailable.");
      return;
    }
    if (sig.maxBytes && file.size > sig.maxBytes) {
      setBusy(false);
      setMessage("Image must be 5 MB or smaller.");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    formData.append("api_key", sig.apiKey ?? "");
    formData.append("timestamp", String(sig.timestamp ?? ""));
    formData.append("folder", sig.folder ?? "branchink");
    formData.append("allowed_formats", sig.allowedFormats ?? "jpg,jpeg,png,webp,gif");
    formData.append("signature", sig.signature);

    const uploadRes = await fetch(sig.uploadUrl, { method: "POST", body: formData });
    const uploadData = (await uploadRes.json()) as { secure_url?: string; error?: { message?: string } };
    setBusy(false);
    if (!uploadRes.ok || !uploadData.secure_url) {
      setMessage(uploadData.error?.message ?? "Image upload failed.");
      return;
    }
    setContentMd((prev) => `${prev}\n\n![${file.name.replace(/\.[^.]+$/, "")}](${uploadData.secure_url})`);
    setMessage("Image uploaded and inserted into Markdown.");
  }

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
        visibility,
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="pine">Edition v1</Badge>
          <span className="font-mono text-xs text-[#73706a] tabular-nums dark:text-[#9aa4ae]">
            Trail: <strong className="text-[#14181c] dark:text-[#f7f5f0]">{snapshots}</strong> snapshots,{" "}
            <strong className="text-[#14181c] dark:text-[#f7f5f0]">{minutes}m</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="post-visibility">Post visibility</label>
          <select
            id="post-visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as "public" | "followers" | "private")}
            className="min-h-[36px] rounded-xl border border-[#e2e5ea] bg-white px-2.5 text-xs font-semibold text-[#111827] focus:border-[#0f766e] focus:outline-none sm:min-h-[32px] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6]"
          >
            <option value="public">Public</option>
            <option value="followers">Followers only</option>
            <option value="private">Private</option>
          </select>
          <label className="inline-flex min-h-[36px] cursor-pointer items-center rounded-lg border border-[#d6d1c7] bg-white px-3 py-1.5 text-xs font-medium text-[#14181c] transition-colors hover:bg-[#efece6] sm:min-h-[32px] dark:border-[#2f3a47] dark:bg-[#171d23] dark:text-[#e7e5e0] dark:hover:bg-[#1f2933]">
            Upload image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImageUpload(file);
                e.target.value = "";
              }}
            />
          </label>
          <div className="flex rounded-lg border border-[#e4e0d8] bg-[#efece6] p-0.5 lg:hidden dark:border-[#252e38] dark:bg-[#101418]">
            <button
              type="button"
              onClick={() => setTab("write")}
              className={`rounded-md px-3 py-1 text-xs font-medium ${tab === "write" ? "bg-white text-[#14181c] shadow-sm dark:bg-[#1f2933] dark:text-[#f7f5f0]" : "text-[#52524e] dark:text-[#9aa4ae]"}`}
            >
              Write
            </button>
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={`rounded-md px-3 py-1 text-xs font-medium ${tab === "preview" ? "bg-white text-[#14181c] shadow-sm dark:bg-[#1f2933] dark:text-[#f7f5f0]" : "text-[#52524e] dark:text-[#9aa4ae]"}`}
            >
              Preview
            </button>
          </div>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? "Publishing..." : "Publish Edition v1"}
          </Button>
        </div>
      </div>

      {message ? (
        <div className="rounded-lg border border-[#efd6b0] bg-[#fdf4e7] px-4 py-3 text-xs text-[#9a3412]">
          {message}
        </div>
      ) : null}

      <Card className="space-y-4 p-4 sm:p-6">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title of your living post"
          required
          className="bk-serif w-full bg-transparent text-2xl sm:text-3xl font-bold tracking-tight text-[#14181c] placeholder:text-[#a8a29e] focus:outline-none dark:text-[#f7f5f0] dark:placeholder:text-[#64707d]"
        />
        <input
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="One-sentence summary shown in the index and diff header"
          required
          className="w-full border-b border-[#e4e0d8] bg-transparent pb-3 text-sm text-[#52524e] placeholder:text-[#a8a29e] focus:border-[#134e4a] focus:outline-none dark:border-[#252e38] dark:text-[#c5ccd4] dark:placeholder:text-[#64707d]"
        />

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
          <label className="space-y-1">
            <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Tags (comma-separated)</span>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. architecture, security, guides"
              className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Freshness Stamp (stack tested on)</span>
            <input
              value={freshness}
              onChange={(e) => setFreshness(e.target.value)}
              placeholder="e.g. Node 22, TypeScript 5"
              className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
            />
          </label>
        </div>

        {/* Side-by-side on desktop, tabbed on mobile/tablet */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={tab === "write" ? "block" : "hidden lg:block"}>
            <div className="mb-1.5 hidden text-[11px] font-semibold uppercase tracking-[0.12em] text-[#73706a] lg:block dark:text-[#9aa4ae]">
              Markdown Source
            </div>
            <textarea
              value={contentMd}
              onChange={(e) => setContentMd(e.target.value)}
              rows={16}
              required
              className="w-full rounded-lg border border-[#d6d1c7] bg-[#f7f5f0] p-4 font-mono text-xs sm:text-sm leading-relaxed text-[#14181c] focus:border-[#134e4a] focus:bg-white focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0] dark:focus:bg-[#101418]"
            />
          </div>

          <div className={tab === "preview" ? "block" : "hidden lg:block"}>
            <div className="mb-1.5 hidden text-[11px] font-semibold uppercase tracking-[0.12em] text-[#73706a] lg:block dark:text-[#9aa4ae]">
              Live Preview
            </div>
            <div
              className="bk-prose min-h-[340px] max-h-[440px] overflow-y-auto rounded-lg border border-[#e4e0d8] bg-white p-4 sm:p-5 dark:border-[#252e38] dark:bg-[#101418]"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          </div>
        </div>
      </Card>
    </form>
  );
}
