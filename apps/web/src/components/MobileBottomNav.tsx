"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellIcon, HomeIcon, PenIcon, SearchIcon, UserIcon } from "./Icons";

export function MobileBottomNav({
  userEmail,
  userHandle,
  userImageUrl = null,
  unreadCount = 0,
}: {
  userEmail: string | null;
  userHandle: string | null;
  userImageUrl?: string | null;
  unreadCount?: number;
}) {
  const pathname = usePathname();
  const handle = userHandle ?? userEmail?.split("@")[0] ?? "";

  const isHome = pathname === "/";
  const isSearch = pathname.startsWith("/search");
  const isWrite = pathname.startsWith("/write");
  const isNotifications = pathname.startsWith("/notifications");
  const isProfile = userEmail
    ? pathname.startsWith(`/u/${handle}`)
    : pathname.startsWith("/auth");

  const itemBase =
    "relative flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-semibold transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:focus-visible:ring-[#2dd4bf]";
  const activeClass =
    "bg-[#e6f4f1] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]";
  const inactiveClass =
    "text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:bg-[#1e2936] dark:hover:text-[#f3f4f6]";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 px-3 md:hidden">
      <nav
        aria-label="Mobile navigation"
        className="pointer-events-auto mx-auto flex max-w-md items-center gap-1 rounded-2xl border border-[#e5e7eb]/90 bg-white/92 p-1.5 shadow-[0_10px_32px_rgba(15,23,42,0.14)] backdrop-blur-xl dark:border-[#2a3441]/90 dark:bg-[#121820]/92 dark:shadow-[0_14px_40px_rgba(0,0,0,0.55)]"
      >
        <Link
          href="/"
          aria-current={isHome ? "page" : undefined}
          className={`${itemBase} ${isHome ? activeClass : inactiveClass}`}
        >
          <HomeIcon className="h-[18px] w-[18px]" />
          <span>Explore</span>
        </Link>

        <Link
          href="/search"
          aria-current={isSearch ? "page" : undefined}
          className={`${itemBase} ${isSearch ? activeClass : inactiveClass}`}
        >
          <SearchIcon className="h-[18px] w-[18px]" />
          <span>Topics</span>
        </Link>

        <Link
          href="/write"
          aria-label="Write a post"
          aria-current={isWrite ? "page" : undefined}
          className={`flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-semibold transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 dark:focus-visible:ring-[#2dd4bf] dark:focus-visible:ring-offset-[#121820] ${
            isWrite
              ? "bg-[#0d625b] text-white shadow-sm dark:bg-[#2dd4bf] dark:text-[#042f2e]"
              : "bg-[#0f766e] text-white shadow-[0_4px_12px_rgba(15,118,110,0.3)] hover:bg-[#0d625b] dark:bg-[#14b8a6] dark:text-[#042f2e] dark:shadow-[0_4px_14px_rgba(20,184,166,0.28)] dark:hover:bg-[#2dd4bf]"
          }`}
        >
          <PenIcon className="h-[18px] w-[18px]" />
          <span>Write</span>
        </Link>

        {userEmail ? (
          <>
            <Link
              href="/notifications"
              aria-current={isNotifications ? "page" : undefined}
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
              className={`${itemBase} ${isNotifications ? activeClass : inactiveClass}`}
            >
              <span className="relative inline-flex">
                <BellIcon className="h-[18px] w-[18px]" />
                {unreadCount > 0 ? (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#0f766e] px-1 text-[9px] font-bold text-white dark:bg-[#2dd4bf] dark:text-[#042f2e]">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </span>
              <span>Alerts</span>
            </Link>

            <Link
              href={`/u/${handle}`}
              aria-current={isProfile ? "page" : undefined}
              aria-label={`Profile @${handle}`}
              className={`${itemBase} ${isProfile ? activeClass : inactiveClass}`}
            >
              {userImageUrl ? (
                <img
                  src={userImageUrl}
                  alt={`@${handle}`}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full object-cover ring-1 ring-[#e5e7eb] dark:ring-[#2a3441]"
                />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e6f4f1] text-[10px] font-bold text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]">
                  {handle.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="max-w-[3.5rem] truncate">Profile</span>
            </Link>
          </>
        ) : (
          <Link
            href="/auth"
            aria-current={isProfile ? "page" : undefined}
            className={`${itemBase} ${isProfile ? activeClass : inactiveClass}`}
          >
            <UserIcon className="h-[18px] w-[18px]" />
            <span>Sign in</span>
          </Link>
        )}
      </nav>
    </div>
  );
}
