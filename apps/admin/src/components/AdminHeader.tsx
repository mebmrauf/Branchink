"use client";

import { useRouter } from "next/navigation";
import { Logo } from "@branchink/ui";

export function AdminHeader({ email }: { email: string }) {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-[#252e38] bg-[#171d23]">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
        <Logo inverted subtitle="Admin Console" />
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="hidden md:inline max-w-[200px] truncate text-xs text-[#9aa4ae]">{email}</span>
          <a
            href={process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}
            className="text-xs font-medium text-[#2dd4bf] hover:underline"
          >
            Public site ↗
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[36px] rounded-lg border border-[#2f3a47] bg-[#101418] px-3 py-1.5 text-xs font-medium text-[#e7e5e0] transition-colors hover:bg-[#1d252e]"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
