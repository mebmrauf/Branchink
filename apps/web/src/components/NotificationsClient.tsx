"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { NotificationDTO } from "@branchink/core";
import { Badge, Button, Card } from "@branchink/ui";

export function NotificationsClient({ initialItems }: { initialItems: NotificationDTO[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [busy, setBusy] = useState(false);
  const unread = items.filter((n) => !n.read).length;

  async function markAllRead() {
    setBusy(true);
    const res = await fetch("/api/notifications", { method: "PATCH" });
    setBusy(false);
    if (res.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      router.refresh();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#73706a] dark:text-[#9aa4ae]">
          {unread > 0 ? `${unread} unread` : "All caught up"}
        </p>
        {unread > 0 ? (
          <Button variant="secondary" size="sm" disabled={busy} onClick={markAllRead}>
            {busy ? "Updating..." : "Mark all read"}
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-[#52524e] dark:text-[#c5ccd4]">No notifications yet.</p>
          <p className="mt-1 text-xs text-[#73706a] dark:text-[#9aa4ae]">
            Updates appear here when someone patches, comments on, forks, or follows your work.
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
              <Link key={item.id} href={href} className="block">
                <Card
                  className={`p-4 transition-colors hover:border-[#134e4a] dark:hover:border-[#2dd4bf] ${
                    !item.read ? "border-[#c8dad6] bg-[#e8f0ee]/50 dark:border-[#134e4a] dark:bg-[#0f2927]/50" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={!item.read ? "pine" : "neutral"}>{item.type.replace("_", " ")}</Badge>
                      <span className="text-sm text-[#14181c] dark:text-[#f7f5f0]">{item.message}</span>
                    </div>
                    <time className="font-mono text-[11px] text-[#73706a] tabular-nums dark:text-[#9aa4ae]">
                      {new Date(item.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      })}
                    </time>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
