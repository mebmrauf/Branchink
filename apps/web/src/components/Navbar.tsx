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
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#faf9f6]/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <Link href="/" className="focus:outline-none">
          <Logo subtitle="Living Posts" />
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          <Link href="/" className="hidden sm:inline-block px-3 py-1.5 text-sm text-stone-600 hover:text-stone-900">
            Feed
          </Link>
          <Link href="/write">
            <Button variant="secondary" size="sm">Write</Button>
          </Link>
          {userEmail ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline text-xs font-medium text-stone-600">
                @{userHandle ?? userEmail.split("@")[0]}
              </span>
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
