"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { NotificationDTO } from "@branchink/core";
import { Badge, Button, Card } from "@branchink/ui";
import { BellIcon, CheckCircleIcon } from "./Icons";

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
        <p className="text-xs font-medium text-[#6b7280] dark:text-[#94a3b8]">
          {unread > 0 ? `${unread} unread` : "All caught up"}
        </p>
        {unread > 0 ? (
          <Button variant="secondary" size="sm" disabled={busy} onClick={markAllRead}>
            <CheckCircleIcon className="h-3.5 w-3.5" />
            {busy ? "Updating..." : "Mark all read"}
          </Button>
        ) : null}
      </div>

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
              <Link key={item.id} href={href} className="block">
                <Card
                  className={`p-4 transition-all duration-150 hover:border-[#0f766e] dark:hover:border-[#2dd4bf] ${
                    !item.read
                      ? "border-[#99f6e4] bg-[#f0fdfa]/70 dark:border-[#115e59] dark:bg-[#042f2e]/40"
                      : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          item.type === "moderation"
                            ? "ochre"
                            : !item.read
                            ? "pine"
                            : "neutral"
                        }
                      >
                        {item.type.replace("_", " ")}
                      </Badge>
                      <span className="text-sm text-[#111827] dark:text-[#f3f4f6]">
                        {item.message}
                      </span>
                    </div>
                    <time className="font-mono text-[11px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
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
