"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "@branchink/ui";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as { error?: string };
    setBusy(false);

    if (!res.ok) {
      setError(data.error ?? "Sign in failed.");
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full max-w-sm rounded-2xl border border-[#222c38] bg-[#121820] p-7 sm:p-8 shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
        <div className="mb-7">
          <Logo inverted subtitle="Admin Console" />
        </div>

        <h1 className="bk-heading text-xl font-bold text-[#f3f4f6]">Sign in</h1>
        <p className="mt-1 text-xs leading-relaxed text-[#94a3b8]">
          Use your administrator email and password to continue.
        </p>

        {error ? (
          <div className="mt-4 rounded-xl border border-[#7f1d1d] bg-[#4c0519]/40 px-3.5 py-2.5 text-xs text-[#fecdd3]">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="flex flex-col gap-2 text-xs">
            <span className="font-semibold text-[#cbd5e1]">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="admin@example.com"
              className="min-h-[44px] w-full rounded-xl border border-[#2a3441] bg-[#0b0f14] px-3.5 py-2 text-sm text-[#f3f4f6] placeholder:text-[#64748b] transition-colors focus:border-[#2dd4bf] focus:outline-none focus:ring-2 focus:ring-[#2dd4bf]/20"
            />
          </label>
          <label className="flex flex-col gap-2 text-xs">
            <span className="font-semibold text-[#cbd5e1]">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="min-h-[44px] w-full rounded-xl border border-[#2a3441] bg-[#0b0f14] px-3.5 py-2 text-sm text-[#f3f4f6] placeholder:text-[#64748b] transition-colors focus:border-[#2dd4bf] focus:outline-none focus:ring-2 focus:ring-[#2dd4bf]/20"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] w-full cursor-pointer rounded-xl bg-[#14b8a6] py-2.5 text-sm font-semibold text-[#042f2e] transition-all hover:bg-[#2dd4bf] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2dd4bf] focus-visible:ring-offset-2 focus-visible:ring-offset-[#121820] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
