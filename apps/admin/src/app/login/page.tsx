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
    <main className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl">
        <div className="mb-6">
          <Logo inverted subtitle="Admin Console" />
        </div>

        <h1 className="text-lg font-semibold text-white">Isolated Admin Sign In</h1>
        <p className="mt-1 text-xs text-slate-400">
          Credentials are verified exclusively against <code className="font-mono text-teal-300">ADMIN_EMAIL</code> and{" "}
          <code className="font-mono text-teal-300">ADMIN_PASSWORD</code> in <code className="font-mono">.env</code>.
        </p>

        {error ? (
          <div className="mt-4 rounded-lg border border-rose-800 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">Admin Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-teal-500 focus:outline-none"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-300">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-teal-500 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-teal-600 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-500 disabled:opacity-50"
          >
            {busy ? "Verifying..." : "Sign in to Admin Console"}
          </button>
        </form>

        <p className="mt-5 text-[11px] text-slate-500">
          Host-only <code className="font-mono">SameSite=Strict</code> session · Zero cookies shared with public site.
        </p>
      </div>
    </main>
  );
}
