"use client";

import { useRouter } from "next/navigation";
import { Logo } from "@branchink/ui";

export function AdminLogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
    >
      Sign out
    </button>
  );
}

export function AdminHeader({ email }: { email: string }) {
  return (
    <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Logo inverted subtitle="Admin Console" />
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-xs text-slate-400">{email}</span>
          <a
            href={process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}
            className="text-xs text-teal-400 hover:underline"
          >
            Open public site ↗
          </a>
          <AdminLogoutButton />
        </div>
      </div>
    </header>
  );
}
