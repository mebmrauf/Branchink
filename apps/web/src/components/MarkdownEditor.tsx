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
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge tone="pine">Edition v1</Badge>
          <span className="font-mono text-xs text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
            Trail: <strong className="text-[#111827] dark:text-[#f3f4f6]">{snapshots}</strong>{" "}
            {snapshots === 1 ? "snapshot" : "snapshots"}, <strong className="text-[#111827] dark:text-[#f3f4f6]">{minutes}m</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="post-visibility">Post visibility</label>
          <select
            id="post-visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as "public" | "followers" | "private")}
            className="h-9 shrink-0 rounded-xl border border-[#e2e5ea] bg-white px-3 text-xs font-semibold leading-none text-[#111827] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:focus:border-[#2dd4bf]"
          >
            <option value="public">Public</option>
            <option value="followers">Followers only</option>
            <option value="private">Private</option>
          </select>
          <label className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-xl border border-[#e2e5ea] bg-white px-3.5 text-xs font-semibold text-[#111827] whitespace-nowrap transition-colors hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#e5e7eb] dark:hover:bg-[#1e2936]">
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
          <div className="inline-flex h-9 shrink-0 items-center rounded-xl border border-[#e5e7eb] bg-[#f3f4f6] p-0.5 lg:hidden dark:border-[#222c38] dark:bg-[#0b0f14]">
            <button
              type="button"
              onClick={() => setTab("write")}
              className={`h-full cursor-pointer rounded-lg px-3 text-xs font-semibold transition-all ${
                tab === "write"
                  ? "bg-white text-[#111827] shadow-xs dark:bg-[#161e27] dark:text-[#f3f4f6]"
                  : "text-[#6b7280] dark:text-[#94a3b8]"
              }`}
            >
              Write
            </button>
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={`h-full cursor-pointer rounded-lg px-3 text-xs font-semibold transition-all ${
                tab === "preview"
                  ? "bg-white text-[#111827] shadow-xs dark:bg-[#161e27] dark:text-[#f3f4f6]"
                  : "text-[#6b7280] dark:text-[#94a3b8]"
              }`}
            >
              Preview
            </button>
          </div>
          <Button type="submit" size="sm" disabled={busy} className="h-9 min-h-[36px] sm:min-h-[36px] shrink-0">
            {busy ? "Publishing..." : "Publish Edition v1"}
          </Button>
        </div>
      </div>

      {message ? (
        <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-xs text-[#b45309] dark:border-[#92400e] dark:bg-[#451a03]/40 dark:text-[#fcd34d]">
          {message}
        </div>
      ) : null}

      <Card className="space-y-4 p-5 sm:p-6">
        <textarea
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            e.currentTarget.style.height = "auto";
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
          rows={1}
          placeholder="Title of your living post"
          required
          className="bk-serif w-full resize-none overflow-hidden bg-transparent text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-[#111827] placeholder:text-[#9ca3af] focus:outline-none dark:text-[#f3f4f6] dark:placeholder:text-[#64748b]"
        />
        <textarea
          value={summary}
          onChange={(e) => {
            setSummary(e.target.value);
            e.currentTarget.style.height = "auto";
            e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
          }}
          rows={2}
          placeholder="One-sentence summary shown in the feed and link preview"
          required
          className="w-full resize-none overflow-hidden border-b border-[#e5e7eb] bg-transparent pb-3 text-sm leading-relaxed text-[#4b5563] placeholder:text-[#9ca3af] focus:border-[#0f766e] focus:outline-none dark:border-[#222c38] dark:text-[#cbd5e1] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf]"
        />

        <div className="grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Tags (comma-separated)</span>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. architecture, security, guides"
              className="min-h-[40px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:focus:border-[#2dd4bf]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Freshness Stamp (stack tested on)</span>
            <input
              value={freshness}
              onChange={(e) => setFreshness(e.target.value)}
              placeholder="e.g. Next.js 16, Postgres 17"
              className="min-h-[40px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:focus:border-[#2dd4bf]"
            />
          </label>
        </div>

        {/* Side-by-side on desktop, tabbed on mobile/tablet */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={tab === "write" ? "block" : "hidden lg:block"}>
            <div className="mb-1.5 hidden text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6b7280] lg:block dark:text-[#94a3b8]">
              Markdown Source
            </div>
            <textarea
              value={contentMd}
              onChange={(e) => setContentMd(e.target.value)}
              rows={16}
              required
              className="w-full rounded-xl border border-[#e2e5ea] bg-[#f8f9f7] p-4 font-mono text-xs sm:text-sm leading-relaxed text-[#111827] focus:border-[#0f766e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:focus:border-[#2dd4bf] dark:focus:bg-[#0b0f14]"
            />
          </div>

          <div className={tab === "preview" ? "block" : "hidden lg:block"}>
            <div className="mb-1.5 hidden text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6b7280] lg:block dark:text-[#94a3b8]">
              Live Preview
            </div>
            <div
              className="bk-prose max-w-none min-h-[340px] max-h-[460px] overflow-y-auto rounded-xl border border-[#e5e7eb] bg-white p-4 sm:p-5 dark:border-[#222c38] dark:bg-[#0b0f14]"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          </div>
        </div>
      </Card>
    </form>
  );
}
