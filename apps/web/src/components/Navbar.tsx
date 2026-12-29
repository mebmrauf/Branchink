"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button, Logo } from "@branchink/ui";
import { BellIcon, LogoutIcon, PenIcon, SearchIcon } from "./Icons";
import { ThemeToggle } from "./ThemeToggle";

export function Navbar({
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
  const router = useRouter();
  const pathname = usePathname();
  const handle = userHandle ?? userEmail?.split("@")[0] ?? "";

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#e5e7eb]/90 bg-[#f8f9f7]/90 backdrop-blur-md dark:border-[#222c38] dark:bg-[#0b0f14]/90">
      <div className="bk-container flex h-16 items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-4 lg:gap-6 min-w-0">
          <Link
            href="/"
            aria-label="BranchInk home"
            className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 dark:focus-visible:ring-[#2dd4bf] dark:focus-visible:ring-offset-[#0b0f14]"
          >
            <Logo subtitle="Living Posts" compactMobile={Boolean(userEmail)} />
          </Link>

          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
            <Link
              href="/"
              aria-current={pathname === "/" ? "page" : undefined}
              className={`inline-flex min-h-[36px] items-center rounded-xl px-3 text-sm font-medium transition-colors ${
                pathname === "/"
                  ? "bg-[#e6f4f1] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]"
                  : "text-[#4b5563] hover:bg-[#eef0f3] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:bg-[#161e27] dark:hover:text-[#f3f4f6]"
              }`}
            >
              Explore
            </Link>
            <Link
              href="/search"
              aria-current={pathname.startsWith("/search") ? "page" : undefined}
              className={`inline-flex min-h-[36px] items-center rounded-xl px-3 text-sm font-medium transition-colors ${
                pathname.startsWith("/search")
                  ? "bg-[#e6f4f1] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]"
                  : "text-[#4b5563] hover:bg-[#eef0f3] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:bg-[#161e27] dark:hover:text-[#f3f4f6]"
              }`}
            >
              Topics
            </Link>
          </nav>
        </div>

        {/* Desktop quick search bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const q = String(fd.get("q") ?? "").trim();
            router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
          }}
          className="hidden lg:flex flex-1 max-w-xs items-center"
        >
          <div className="relative w-full">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280] dark:text-[#64748b]" />
            <input
              type="search"
              name="q"
              aria-label="Search posts and topics"
              placeholder="Search posts or topics..."
              className="h-9 w-full rounded-xl border border-[#e2e5ea] bg-white pl-9 pr-3 text-xs text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#121820] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
            />
          </div>
        </form>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <Link
            href="/search"
            aria-label="Search posts"
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-xl border border-[#e2e5ea] bg-white text-[#4b5563] transition-colors hover:bg-[#f3f4f6] hover:text-[#111827] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#94a3b8] dark:hover:bg-[#1e2936] dark:hover:text-[#f3f4f6]"
          >
            <SearchIcon className="h-4 w-4" />
          </Link>

          <ThemeToggle />

          <Link
            href="/write"
            aria-label="Write a post"
            title="Write a post"
            className="inline-flex h-9 w-9 sm:w-auto items-center justify-center sm:gap-1.5 rounded-xl border border-[#e2e5ea] bg-white px-0 sm:px-3.5 text-xs font-semibold text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-150 hover:border-[#cfd5dd] hover:bg-[#f3f4f6] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] focus-visible:ring-offset-2 whitespace-nowrap dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#e5e7eb] dark:hover:border-[#394657] dark:hover:bg-[#1e2936] dark:focus-visible:ring-[#2dd4bf] dark:focus-visible:ring-offset-[#0b0f14]"
          >
            <PenIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Write</span>
          </Link>

          {userEmail ? (
            <div className="flex items-center gap-1 sm:gap-2">
              <Link
                href="/notifications"
                aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
                title="Notifications"
                className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#e2e5ea] bg-white text-[#4b5563] transition-colors hover:bg-[#f3f4f6] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#94a3b8] dark:hover:bg-[#1e2936] dark:hover:text-[#f3f4f6] dark:focus-visible:ring-[#2dd4bf]"
              >
                <BellIcon className="h-4 w-4" />
                {unreadCount > 0 ? (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#0f766e] px-1 text-[10px] font-bold text-white dark:bg-[#2dd4bf] dark:text-[#042f2e]">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Link>
              <Link
                href={`/u/${handle}`}
                title={`View profile @${handle}`}
                className="inline-flex h-9 w-9 sm:w-auto items-center justify-center sm:justify-start gap-2 rounded-xl border border-[#e2e5ea] bg-white px-0 sm:px-2 text-xs font-semibold text-[#111827] transition-colors hover:border-[#0f766e] hover:text-[#0f766e] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:border-[#2dd4bf] dark:hover:text-[#2dd4bf]"
              >
                {userImageUrl ? (
                  <img
                    src={userImageUrl}
                    alt={`@${handle}`}
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 rounded-full object-cover ring-1 ring-[#e5e7eb] dark:ring-[#2a3441]"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#e6f4f1] text-[10px] font-bold text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]">
                    {handle.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[100px] truncate pr-0.5">@{handle}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-[#4b5563] transition-colors hover:bg-[#eef0f3] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] dark:text-[#94a3b8] dark:hover:bg-[#1a222d] dark:hover:text-[#f3f4f6] dark:focus-visible:ring-[#2dd4bf]"
              >
                <LogoutIcon className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link href="/auth">
              <Button variant="primary" size="sm">Sign in</Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
