"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Logo } from "@branchink/ui";
import { ThemeToggle } from "./ThemeToggle";

export function Navbar({
  userEmail,
  userHandle,
  unreadCount = 0,
}: {
  userEmail: string | null;
  userHandle: string | null;
  unreadCount?: number;
}) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#e4e0d8] bg-[#f7f5f0]/95 backdrop-blur dark:border-[#252e38] dark:bg-[#101418]/95">
      <div className="bk-container flex h-16 items-center justify-between gap-2">
        <Link
          href="/"
          className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#134e4a] focus-visible:ring-offset-2 dark:focus-visible:ring-[#2dd4bf] dark:focus-visible:ring-offset-[#101418]"
        >
          <Logo subtitle="Living Posts" />
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/"
            className="hidden md:inline-flex min-h-[36px] items-center rounded-lg px-3 text-sm font-medium text-[#52524e] transition-colors hover:bg-[#efece6] hover:text-[#14181c] dark:text-[#c5ccd4] dark:hover:bg-[#171d23] dark:hover:text-[#f7f5f0]"
          >
            Index
          </Link>
          <Link
            href="/search"
            className="inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-xs sm:text-sm font-medium text-[#52524e] transition-colors hover:bg-[#efece6] hover:text-[#14181c] dark:text-[#c5ccd4] dark:hover:bg-[#171d23] dark:hover:text-[#f7f5f0]"
          >
            Search
          </Link>
          <ThemeToggle />
          <Link href="/write">
            <Button variant="secondary" size="sm">Write</Button>
          </Link>
          {userEmail ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                href="/notifications"
                aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
                className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d6d1c7] bg-white text-[#52524e] transition-colors hover:bg-[#efece6] hover:text-[#14181c] dark:border-[#2f3a47] dark:bg-[#171d23] dark:text-[#c5ccd4] dark:hover:bg-[#1f2933] dark:hover:text-[#f7f5f0]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                {unreadCount > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#134e4a] px-1 text-[10px] font-bold text-[#f7f5f0] dark:bg-[#2dd4bf] dark:text-[#101418]">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Link>
              <Link
                href={`/u/${userHandle ?? userEmail.split("@")[0]}`}
                className="hidden sm:inline max-w-[140px] truncate text-xs font-medium text-[#134e4a] hover:underline dark:text-[#2dd4bf]"
              >
                @{userHandle ?? userEmail.split("@")[0]}
              </Link>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Sign out
              </Button>
            </div>
          ) : (
            <Link href="/auth">
              <Button variant="primary" size="sm">Sign in</Button>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
