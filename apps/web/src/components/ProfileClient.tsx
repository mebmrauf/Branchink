"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button, Card } from "@branchink/ui";
import { BookmarkIcon, BookOpenIcon, PenIcon } from "./Icons";

type ProfileTab = "posts" | "bookmarks" | "settings";

export function ProfileClient({
  isOwnProfile,
  canEdit,
  postCount,
  bookmarkCount,
  postsContent,
  bookmarksContent,
  settingsContent,
}: {
  isOwnProfile: boolean;
  canEdit: boolean;
  postCount: number;
  bookmarkCount: number;
  postsContent: ReactNode;
  bookmarksContent: ReactNode;
  settingsContent: ReactNode;
}) {
  const [tab, setTab] = useState<ProfileTab>("posts");

  const tabs: Array<{ id: ProfileTab; label: string; count?: number }> = [
    { id: "posts", label: "Posts", count: postCount },
    ...(isOwnProfile ? [{ id: "bookmarks" as const, label: "Bookmarks", count: bookmarkCount }] : []),
    ...(canEdit ? [{ id: "settings" as const, label: "Account settings" }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] dark:border-[#222c38]">
        <div role="tablist" aria-label="Profile sections" className="flex items-center gap-1 -mb-px overflow-x-auto">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:focus-visible:ring-[#2dd4bf] ${
                  active
                    ? "border-[#0f766e] text-[#0f766e] dark:border-[#2dd4bf] dark:text-[#2dd4bf]"
                    : "border-transparent text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === "number" ? (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                      active
                        ? "bg-[#f0fdfa] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]"
                        : "bg-[#f3f4f6] text-[#6b7280] dark:bg-[#1a222d] dark:text-[#94a3b8]"
                    }`}
                  >
                    {item.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {canEdit && tab !== "settings" ? (
          <div className="pb-2">
            <Button variant="secondary" size="sm" onClick={() => setTab("settings")}>
              Edit profile
            </Button>
          </div>
        ) : null}
      </div>

      {tab === "posts" ? (
        postCount === 0 ? (
          <Card className="border-dashed p-10 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f0fdfa] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]">
              <BookOpenIcon className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
              No published posts yet
            </p>
            <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              {isOwnProfile
                ? "Share your first living post and update it anytime as your ideas evolve."
                : "Check back later for new posts from this author."}
            </p>
            {isOwnProfile ? (
              <Link href="/write" className="mt-4 inline-block">
                <Button size="sm">
                  <PenIcon className="h-3.5 w-3.5" />
                  Write a post
                </Button>
              </Link>
            ) : null}
          </Card>
        ) : (
          <div className="space-y-4">{postsContent}</div>
        )
      ) : null}

      {tab === "bookmarks" && isOwnProfile ? (
        bookmarkCount === 0 ? (
          <Card className="border-dashed p-10 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f0fdfa] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]">
              <BookmarkIcon className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-[#111827] dark:text-[#f3f4f6]">
              No saved bookmarks yet
            </p>
            <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              Click Bookmark on any post while reading to keep it handy here.
            </p>
            <Link href="/search" className="mt-4 inline-block">
              <Button variant="secondary" size="sm">Explore posts</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-4">{bookmarksContent}</div>
        )
      ) : null}

      {tab === "settings" && canEdit ? settingsContent : null}
    </div>
  );
}
