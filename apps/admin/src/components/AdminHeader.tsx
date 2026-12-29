"use client";

import { useRouter } from "next/navigation";
import { Logo } from "@branchink/ui";
import { AdminThemeToggle } from "./AdminThemeToggle";

export function AdminHeader({ email, publicSiteUrl }: { email: string; publicSiteUrl?: string }) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#e5e7eb] bg-[#f8f9fa]/90 backdrop-blur-md dark:border-[#222c38] dark:bg-[#0b0f14]/90">
      <div className="bk-container flex min-h-16 items-center justify-between gap-3 py-2">
        <Logo subtitle="Admin Console" />
        <div className="flex items-center gap-2 sm:gap-2.5">
          <span className="hidden md:inline max-w-[220px] truncate text-xs text-[#6b7280] dark:text-[#94a3b8]">
            {email}
          </span>
          {publicSiteUrl ? (
            <a
              href={publicSiteUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex min-h-[36px] items-center rounded-xl px-2.5 text-xs font-semibold text-[#0f766e] transition-colors hover:bg-[#f0fdfa] dark:text-[#2dd4bf] dark:hover:bg-[#042f2e]"
            >
              Open site ↗
            </a>
          ) : null}
          <AdminThemeToggle />
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="min-h-[36px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
