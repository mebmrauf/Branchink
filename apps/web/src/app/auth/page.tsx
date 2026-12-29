"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "@branchink/ui";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);

    const payload =
      mode === "register" ? { name, handle, email, password } : { email, password };

    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { error?: string; message?: string };
    setBusy(false);

    if (!res.ok) {
      setStatus({ kind: "error", text: data.error ?? "Authentication failed." });
      return;
    }

    setStatus({ kind: "ok", text: data.message ?? "Signed in! Redirecting..." });
    router.refresh();
    router.push("/");
  }

  return (
    <div className="mx-auto max-w-md px-5 py-14">
      <Card className="p-7">
        <div className="flex rounded-lg bg-stone-100 p-1 mb-6 text-sm font-medium">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 rounded-md py-1.5 transition-colors ${
              mode === "login" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`flex-1 rounded-md py-1.5 transition-colors ${
              mode === "register" ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"
            }`}
          >
            Create account
          </button>
        </div>

        <h1 className="text-xl font-bold tracking-tight text-stone-900">
          {mode === "login" ? "Welcome back" : "Join Branchink"}
        </h1>
        <p className="mt-1 text-xs text-stone-500">
          {mode === "register"
            ? "Passwords require at least 8 characters. Verification email sent via Resend."
            : "Sign in with your Branchink email and password."}
        </p>

        {status ? (
          <div
            className={`mt-4 rounded-lg border px-3 py-2 text-xs ${
              status.kind === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {status.text}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === "register" ? (
            <>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-stone-700">Full Name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-stone-700">Handle</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="your-handle"
                  required
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                />
              </label>
            </>
          ) : null}

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-stone-700">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-stone-700">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </label>

          <Button type="submit" disabled={busy} className="w-full mt-2">
            {busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>

        <p className="mt-5 text-center text-[11px] text-stone-400">
          GitHub &amp; Google OAuth (free tier) plug in cleanly once client IDs are added to <code className="font-mono">.env</code>.
        </p>
      </Card>
    </div>
  );
}
