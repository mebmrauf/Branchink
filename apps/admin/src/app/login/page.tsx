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
      setError(data.error ?? "Login failed.");
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-sm rounded-xl border border-[#252e38] bg-[#171d23] p-6 sm:p-7">
        <div className="mb-6">
          <Logo inverted subtitle="Admin Console" />
        </div>

        <h1 className="text-lg font-semibold tracking-tight text-[#e7e5e0]">Isolated Admin Sign In</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#9aa4ae]">
          Verified against <code className="font-mono text-[#2dd4bf]">ADMIN_EMAIL</code> and{" "}
          <code className="font-mono text-[#2dd4bf]">ADMIN_PASSWORD</code> from <code className="font-mono">.env</code>.
        </p>

        {error ? (
          <div className="mt-4 rounded-lg border border-[#7f1d1d] bg-[#2a1216] px-3 py-2 text-xs text-[#fecdd3]">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[#c5ccd4]">Admin Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full min-h-[42px] rounded-lg border border-[#2f3a47] bg-[#101418] px-3 py-2 text-sm text-[#e7e5e0] focus:border-[#14b8a6] focus:outline-none"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[#c5ccd4]">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full min-h-[42px] rounded-lg border border-[#2f3a47] bg-[#101418] px-3 py-2 text-sm text-[#e7e5e0] focus:border-[#14b8a6] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[42px] w-full rounded-lg bg-[#134e4a] py-2.5 text-sm font-medium text-[#f7f5f0] transition-colors hover:bg-[#0f766e] active:scale-[0.98] disabled:opacity-50"
          >
            {busy ? "Verifying..." : "Sign in to Admin Console"}
          </button>
        </form>

        <p className="mt-5 text-[11px] leading-relaxed text-[#7c8794]">
          Host-only <code className="font-mono">SameSite=Strict</code> session. Zero cookies shared with public site.
        </p>
      </div>
    </main>
  );
}
