"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Logo } from "@branchink/ui";

export function Navbar({ userEmail, userHandle }: { userEmail: string | null; userHandle: string | null }) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#e4e0d8] bg-[#f7f5f0]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#134e4a] focus-visible:ring-offset-2 rounded-lg">
          <Logo subtitle="Living Posts" />
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2.5">
          <Link
            href="/"
            className="hidden md:inline-flex min-h-[36px] items-center rounded-lg px-3 text-sm font-medium text-[#52524e] transition-colors hover:bg-[#efece6] hover:text-[#14181c]"
          >
            Index
          </Link>
          <Link
            href="/search"
            className="inline-flex min-h-[36px] items-center rounded-lg px-2.5 text-xs sm:text-sm font-medium text-[#52524e] transition-colors hover:bg-[#efece6] hover:text-[#14181c]"
          >
            Search
          </Link>
          <Link href="/write">
            <Button variant="secondary" size="sm">Write</Button>
          </Link>
          {userEmail ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                href={`/u/${userHandle ?? userEmail.split("@")[0]}`}
                className="hidden sm:inline max-w-[140px] truncate text-xs font-medium text-[#134e4a] hover:underline"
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
