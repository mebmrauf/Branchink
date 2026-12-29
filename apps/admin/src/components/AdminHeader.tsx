"use client";

import { useRouter } from "next/navigation";
import { Logo } from "@branchink/ui";

export function AdminHeader({ email, publicSiteUrl }: { email: string; publicSiteUrl?: string }) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#222c38] bg-[#0b0f14]/90 backdrop-blur-md">
      <div className="bk-container flex min-h-16 flex-wrap items-center justify-between gap-3 py-2.5">
        <Logo inverted subtitle="Admin Console" />
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="hidden md:inline max-w-[220px] truncate text-xs text-[#94a3b8]">{email}</span>
          {publicSiteUrl ? (
            <a
              href={publicSiteUrl}
              className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[#2dd4bf] transition-colors hover:bg-[#042f2e]"
            >
              Open site ↗
            </a>
          ) : null}
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[36px] cursor-pointer rounded-xl border border-[#2a3441] bg-[#161e27] px-3.5 py-1.5 text-xs font-semibold text-[#f3f4f6] transition-colors hover:bg-[#1e2936]"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
