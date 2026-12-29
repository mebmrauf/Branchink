"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@branchink/ui";
import { CheckIcon, CopyIcon, ShareIcon } from "./Icons";

export function ShareButton({
  title,
  text,
  path,
  label = "Share",
}: {
  title: string;
  text?: string;
  path?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [resolvedAlign, setResolvedAlign] = useState<"left" | "right">("right");
  const [copied, setCopied] = useState(false);
  const [manualCopyUrl, setManualCopyUrl] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const menuWidth = 192;
      if (rect.right - menuWidth < 12) setResolvedAlign("left");
      else setResolvedAlign("right");
    }
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  function getUrl(): string {
    if (typeof window === "undefined") return "";
    if (!path) return window.location.href;
    return path.startsWith("http") ? path : `${window.location.origin}${path}`;
  }

  async function handleCopy() {
    const url = getUrl();
    try {
      await navigator.clipboard.writeText(url);
      setManualCopyUrl(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Inline fallback for restricted clipboard contexts (no native browser prompt).
      setManualCopyUrl(url);
    }
  }

  async function handlePrimaryClick() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function" && window.matchMedia("(max-width: 640px)").matches) {
      try {
        await navigator.share({ title, text: text ?? title, url: getUrl() });
        return;
      } catch {
        // User cancelled or share failed; fall through to menu.
      }
    }
    setOpen((v) => !v);
  }

  const shareUrl = getUrl();
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(text ? `${title} - ${text}` : title);

  return (
    <div ref={containerRef} className="relative inline-block">
      <Button
        variant="secondary"
        size="sm"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => void handlePrimaryClick()}
      >
        {copied ? <CheckIcon className="h-3.5 w-3.5 text-[#0f766e] dark:text-[#2dd4bf]" /> : <ShareIcon className="h-3.5 w-3.5" />}
        {copied ? "Copied" : label}
      </Button>

      {open ? (
        <div
          role="menu"
          className={`absolute z-40 mt-2 w-48 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#e5e7eb] bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.12)] dark:border-[#2a3441] dark:bg-[#161e27] dark:shadow-[0_12px_32px_rgba(0,0,0,0.45)] ${
            resolvedAlign === "right" ? "right-0" : "left-0"
          }`}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => void handleCopy()}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#111827] transition-colors hover:bg-[#f3f4f6] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
          >
            {copied ? <CheckIcon className="h-3.5 w-3.5 text-[#0f766e] dark:text-[#2dd4bf]" /> : <CopyIcon className="h-3.5 w-3.5 text-[#6b7280] dark:text-[#94a3b8]" />}
            {copied ? "Link copied!" : "Copy link"}
          </button>
          {manualCopyUrl ? (
            <div className="px-2 pb-1.5">
              <input
                type="text"
                readOnly
                value={manualCopyUrl}
                aria-label="Shareable link"
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-lg border border-[#e2e5ea] bg-[#f8f9f7] px-2.5 py-1.5 font-mono text-[11px] text-[#111827] focus:border-[#0f766e] focus:outline-none dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6]"
              />
            </div>
          ) : null}
          <a
            role="menuitem"
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#f3f4f6] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
          >
            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-[#0a66c2] text-[9px] font-bold text-white">
              in
            </span>
            Share on LinkedIn
          </a>
          <a
            role="menuitem"
            href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#f3f4f6] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
          >
            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-[#111827] text-[9px] font-bold text-white dark:bg-[#f3f4f6] dark:text-[#0b0f14]">
              X
            </span>
            Share on X
          </a>
          <a
            role="menuitem"
            href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${shareUrl}`)}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#f3f4f6] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
          >
            <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-[#16a34a] text-[9px] font-bold text-white">
              W
            </span>
            Share on WhatsApp
          </a>
        </div>
      ) : null}
    </div>
  );
}
