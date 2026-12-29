"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { renderSafeMarkdownHtml } from "@branchink/core/markdown";
import { Button, Card } from "@branchink/ui";
import { CheckCircleIcon, PenIcon } from "./Icons";

const STARTER_TEMPLATE = `## Hi, I'm a builder & writer

I publish living guides and field notes that evolve as tools change.

- **Currently exploring:** Postgres, edge runtimes, and developer tools
- **Open to:** Suggested edits and thoughtful forks
- **Find me on:** [GitHub](https://github.com/)
`;

export function ProfileReadmeCard({
  handle,
  isOwnProfile,
  canEdit,
  initialMd,
  initialHtml,
}: {
  handle: string;
  isOwnProfile: boolean;
  canEdit: boolean;
  initialMd: string;
  initialHtml: string;
}) {
  const router = useRouter();
  const [savedMd, setSavedMd] = useState(initialMd);
  const [savedHtml, setSavedHtml] = useState(initialHtml);
  const [draft, setDraft] = useState(initialMd);
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const previewHtml = useMemo(() => {
    if (!draft.trim()) return "";
    return renderSafeMarkdownHtml(draft);
  }, [draft]);

  if (!savedMd.trim() && !canEdit) {
    return null;
  }

  async function handleSave() {
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/profile/readme", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ readmeMd: draft }),
    });
    const data = (await res.json()) as { error?: string; readmeMd?: string; readmeHtml?: string };
    setBusy(false);

    if (!res.ok) {
      setStatus({ kind: "error", text: data.error ?? "Could not save README.md." });
      return;
    }

    setSavedMd(data.readmeMd ?? "");
    setSavedHtml(data.readmeHtml ?? "");
    setDraft(data.readmeMd ?? "");
    setEditing(false);
    setStatus({ kind: "ok", text: "README.md saved." });
    router.refresh();
  }

  return (
    <Card className="overflow-hidden">
      {/* GitHub-style file header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#f8f9f7] px-4 py-2.5 sm:px-5 dark:border-[#222c38] dark:bg-[#0e1319]">
        <div className="flex items-center gap-1.5 font-mono text-xs text-[#4b5563] dark:text-[#94a3b8]">
          <span>{handle}</span>
          <span>/</span>
          <strong className="font-semibold text-[#111827] dark:text-[#f3f4f6]">README.md</strong>
        </div>

        <div className="flex items-center gap-2">
          {savedMd.trim() ? (
            <a
              href={`/u/${encodeURIComponent(handle)}/readme.md`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg border border-[#e2e5ea] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#4b5563] transition-colors hover:bg-[#f3f4f6] hover:text-[#111827] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#cbd5e1] dark:hover:bg-[#1e2936]"
            >
              Raw
            </a>
          ) : null}
          {canEdit && !editing ? (
            <Button
              variant="secondary"
              size="sm"
              className="h-8 min-h-[32px] px-2.5 text-xs"
              onClick={() => {
                setDraft(savedMd || STARTER_TEMPLATE);
                setMode("write");
                setStatus(null);
                setEditing(true);
              }}
            >
              <PenIcon className="h-3 w-3" />
              {savedMd.trim() ? "Edit README" : "Add README.md"}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Editor mode */}
      {editing && canEdit ? (
        <div className="p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-[#e5e7eb] bg-[#f3f4f6] p-1 text-xs font-semibold dark:border-[#222c38] dark:bg-[#0b0f14]">
              <button
                type="button"
                onClick={() => setMode("write")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition-colors ${
                  mode === "write"
                    ? "bg-white text-[#111827] shadow-xs dark:bg-[#161e27] dark:text-[#f3f4f6]"
                    : "text-[#6b7280] dark:text-[#94a3b8]"
                }`}
              >
                Write
              </button>
              <button
                type="button"
                onClick={() => setMode("preview")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition-colors ${
                  mode === "preview"
                    ? "bg-white text-[#111827] shadow-xs dark:bg-[#161e27] dark:text-[#f3f4f6]"
                    : "text-[#6b7280] dark:text-[#94a3b8]"
                }`}
              >
                Preview
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDraft(STARTER_TEMPLATE)}
                className="cursor-pointer text-xs font-medium text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
              >
                Use template
              </button>
              <span className="font-mono text-[11px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
                {draft.length}/15,000
              </span>
            </div>
          </div>

          {mode === "write" ? (
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={12}
              maxLength={15_000}
              placeholder="Write Markdown for your profile README (headings, links, lists, code blocks, images)..."
              className="w-full rounded-xl border border-[#e2e5ea] bg-[#f8f9f7] p-3.5 font-mono text-xs leading-relaxed text-[#111827] focus:border-[#0f766e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:focus:border-[#2dd4bf]"
            />
          ) : (
            <div className="min-h-[12rem] rounded-xl border border-[#e5e7eb] bg-white p-4 sm:p-5 dark:border-[#222c38] dark:bg-[#121820]">
              {previewHtml ? (
                <div
                  className="bk-prose max-w-none"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              ) : (
                <p className="text-xs text-[#6b7280] dark:text-[#94a3b8]">Nothing to preview yet.</p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs text-[#6b7280] dark:text-[#94a3b8]">
              {status?.kind === "error" ? (
                <span className="text-[#be123c] dark:text-[#fda4af]">{status.text}</span>
              ) : (
                "Supports headings, bold, links, lists, quotes, code blocks, --- dividers, SVG badges (![badge](https://img.shields.io/...)), linked badges ([![alt](img)](url)), and safe <img> tags."
              )}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setDraft(savedMd);
                  setEditing(false);
                  setStatus(null);
                }}
              >
                Cancel
              </Button>
              <Button type="button" size="sm" disabled={busy} onClick={handleSave}>
                {busy ? "Saving..." : "Save README"}
              </Button>
            </div>
          </div>
        </div>
      ) : savedHtml ? (
        <div className="p-5 sm:p-6 space-y-3">
          {status?.kind === "ok" ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#f0fdfa] px-3 py-1.5 text-xs font-medium text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]">
              <CheckCircleIcon className="h-3.5 w-3.5" />
              {status.text}
            </div>
          ) : null}
          <div
            className="bk-prose max-w-none"
            dangerouslySetInnerHTML={{ __html: savedHtml }}
          />
        </div>
      ) : isOwnProfile ? (
        <div className="p-5 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">
              You found a special profile README!
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#4b5563] dark:text-[#94a3b8]">
              Like GitHub, add a custom <span className="font-mono">README.md</span> to introduce yourself, highlight favorite posts, and share links right at the top of your profile.
            </p>
          </div>
          <Button
            size="sm"
            className="shrink-0"
            onClick={() => {
              setDraft(STARTER_TEMPLATE);
              setMode("write");
              setEditing(true);
            }}
          >
            Create README.md
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
