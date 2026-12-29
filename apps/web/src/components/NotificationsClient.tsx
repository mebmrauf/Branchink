"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { NotificationDTO } from "@branchink/core";
import { Badge, Button, Card } from "@branchink/ui";
import { BellIcon, CheckCircleIcon } from "./Icons";

const SKIP_CONFIRM_KEY = "bk-skip-notif-delete-confirm";
const REVEAL_WIDTH = 88;

function TrashIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

function SwipeableNotificationRow({
  item,
  href,
  isOpen,
  onOpenChange,
  onRequestDelete,
  deleting,
}: {
  item: NotificationDTO;
  href: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onRequestDelete: (id: string) => void;
  deleting: boolean;
}) {
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number; base: number; locked: "h" | "v" | null } | null>(
    null
  );
  const movedRef = useRef(false);

  useEffect(() => {
    if (!dragging) {
      setOffsetX(isOpen ? -REVEAL_WIDTH : 0);
    }
  }, [isOpen, dragging]);

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    if (!t || deleting) return;
    movedRef.current = false;
    startRef.current = {
      x: t.clientX,
      y: t.clientY,
      base: isOpen ? -REVEAL_WIDTH : 0,
      locked: null,
    };
  }

  function onTouchMove(e: React.TouchEvent) {
    const t = e.touches[0];
    const start = startRef.current;
    if (!t || !start) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.locked = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
      if (start.locked === "h") {
        setDragging(true);
        movedRef.current = true;
      }
    }

    if (start.locked !== "h") return;
    const rawNext = start.base + dx;
    const clamped = Math.max(-REVEAL_WIDTH - 24, Math.min(0, rawNext));
    setOffsetX(clamped);
  }

  function onTouchEnd() {
    const start = startRef.current;
    startRef.current = null;
    if (!start || start.locked !== "h") {
      setDragging(false);
      return;
    }
    setDragging(false);
    const shouldOpen = offsetX <= -REVEAL_WIDTH * 0.45;
    setOffsetX(shouldOpen ? -REVEAL_WIDTH : 0);
    onOpenChange(shouldOpen);
  }

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Revealed swipe action */}
      <div className="absolute inset-y-0 right-0 flex w-[88px] items-stretch">
        <button
          type="button"
          disabled={deleting}
          onClick={() => onRequestDelete(item.id)}
          className="flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-r-2xl bg-[#e11d48] text-xs font-semibold text-white transition-colors hover:bg-[#be123c] disabled:opacity-60"
        >
          <TrashIcon className="h-4 w-4" />
          <span>Delete</span>
        </button>
      </div>

      {/* Sliding foreground card */}
      <div
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        style={{
          transform: `translate3d(${offsetX}px, 0, 0)`,
          transition: dragging ? "none" : "transform 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="relative z-10 touch-pan-y"
      >
        <Card
          className={`p-4 transition-colors duration-150 hover:border-[#0f766e] dark:hover:border-[#2dd4bf] ${
            !item.read
              ? "border-[#99f6e4] bg-[#f0fdfa] dark:border-[#115e59] dark:bg-[#0c2322]"
              : "bg-white dark:bg-[#121820]"
          } ${deleting ? "opacity-60" : ""}`}
        >
          <div className="flex items-start justify-between gap-3">
            <Link
              href={href}
              onClick={(e) => {
                if (movedRef.current || isOpen) {
                  e.preventDefault();
                  onOpenChange(false);
                }
              }}
              className="min-w-0 flex-1"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  tone={
                    item.type === "moderation" ? "ochre" : !item.read ? "pine" : "neutral"
                  }
                >
                  {item.type.replace("_", " ")}
                </Badge>
                <span className="text-sm text-[#111827] dark:text-[#f3f4f6]">
                  {item.message}
                </span>
              </div>
              <time className="mt-1.5 block font-mono text-[11px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
                {new Date(item.createdAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </time>
            </Link>

            <button
              type="button"
              disabled={deleting}
              aria-label="Delete notification"
              title="Delete notification"
              onClick={(e) => {
                e.stopPropagation();
                onRequestDelete(item.id);
              }}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#6b7280] transition-colors hover:bg-[#fff1f2] hover:text-[#be123c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e11d48]/40 disabled:opacity-50 dark:text-[#94a3b8] dark:hover:bg-[#4c0519]/50 dark:hover:text-[#fda4af]"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function NotificationsClient({ initialItems }: { initialItems: NotificationDTO[] }) {
  const [items, setItems] = useState(initialItems);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [swipedId, setSwipedId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [skipConfirm, setSkipConfirm] = useState(false);
  const [dontAskChecked, setDontAskChecked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const unread = items.filter((n) => !n.read).length;

  useEffect(() => {
    try {
      setSkipConfirm(localStorage.getItem(SKIP_CONFIRM_KEY) === "1");
    } catch {
      // Ignore storage access errors.
    }
  }, []);

  useEffect(() => {
    if (!pendingDeleteId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !deletingId) {
        setPendingDeleteId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingDeleteId, deletingId]);

  async function markAllRead() {
    setBusy(true);
    setErrorMsg(null);
    const res = await fetch("/api/notifications", { method: "PATCH" });
    setBusy(false);
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    } else {
      setErrorMsg("Could not mark notifications as read.");
    }
  }

  async function performDelete(id: string) {
    setDeletingId(id);
    setErrorMsg(null);
    const res = await fetch("/api/notifications", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setDeletingId(null);
    setPendingDeleteId(null);
    setSwipedId(null);

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setErrorMsg(data.error ?? "Could not delete notification.");
      return;
    }

    setItems((prev) => prev.filter((n) => n.id !== id));
  }

  function requestDelete(id: string) {
    setErrorMsg(null);
    if (skipConfirm) {
      void performDelete(id);
      return;
    }
    setDontAskChecked(false);
    setPendingDeleteId(id);
  }

  function confirmDelete() {
    if (!pendingDeleteId) return;
    if (dontAskChecked) {
      setSkipConfirm(true);
      try {
        localStorage.setItem(SKIP_CONFIRM_KEY, "1");
      } catch {
        // Ignore storage errors.
      }
    }
    void performDelete(pendingDeleteId);
  }

  function resetSkipConfirm() {
    setSkipConfirm(false);
    try {
      localStorage.removeItem(SKIP_CONFIRM_KEY);
    } catch {
      // Ignore storage errors.
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">
          <span>{unread > 0 ? `${unread} unread` : "All caught up"}</span>
          {items.length > 0 ? (
            <span className="hidden text-[11px] sm:inline">
              Swipe left on mobile or click trash to delete
            </span>
          ) : null}
          {skipConfirm ? (
            <button
              type="button"
              onClick={resetSkipConfirm}
              className="cursor-pointer text-[11px] font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
            >
              Ask before deleting
            </button>
          ) : null}
        </div>
        {unread > 0 ? (
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => void markAllRead()}>
            <CheckCircleIcon className="h-3.5 w-3.5" />
            {busy ? "Updating..." : "Mark all read"}
          </Button>
        ) : null}
      </div>

      {errorMsg ? (
        <p className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-xs text-[#be123c] dark:border-[#7f1d1d] dark:bg-[#4c0519]/40 dark:text-[#fecdd3]">
          {errorMsg}
        </p>
      ) : null}

      {items.length === 0 ? (
        <Card className="border-dashed p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f0fdfa] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]">
            <BellIcon className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
            No notifications yet
          </p>
          <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
            Updates appear here when someone suggests an edit, comments, forks your post, or follows you.
          </p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const href =
              item.type === "follow"
                ? `/u/${item.actorHandle}`
                : item.entitySlug
                ? `/posts/${item.entitySlug}`
                : "/";
            return (
              <SwipeableNotificationRow
                key={item.id}
                item={item}
                href={href}
                isOpen={swipedId === item.id}
                onOpenChange={(open) => setSwipedId(open ? item.id : null)}
                onRequestDelete={requestDelete}
                deleting={deletingId === item.id}
              />
            );
          })}
        </div>
      )}

      {pendingDeleteId ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete notification"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingId) {
              setPendingDeleteId(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs dark:bg-black/70"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-2xl space-y-4 dark:border-[#222c38] dark:bg-[#121820]">
            <div>
              <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">
                Delete notification?
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#6b7280] dark:text-[#94a3b8]">
                This notification will be removed from your list permanently.
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#374151] select-none dark:text-[#cbd5e1]">
              <input
                type="checkbox"
                checked={dontAskChecked}
                onChange={(e) => setDontAskChecked(e.target.checked)}
                className="h-4 w-4 rounded border-[#d1d5db] accent-[#0f766e] dark:border-[#374151] dark:accent-[#2dd4bf]"
              />
              <span>Don&apos;t ask me again</span>
            </label>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={Boolean(deletingId)}
                onClick={() => setPendingDeleteId(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={Boolean(deletingId)}
                onClick={confirmDelete}
              >
                {deletingId ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
