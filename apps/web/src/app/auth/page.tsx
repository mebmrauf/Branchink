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

    setStatus({ kind: "ok", text: data.message ?? "Signed in. Redirecting..." });
    router.refresh();
    router.push("/");
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <Card className="p-6 sm:p-7">
        <div className="mb-6 flex rounded-lg border border-[#e4e0d8] bg-[#efece6] p-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`min-h-[38px] flex-1 rounded-md transition-colors ${
              mode === "login" ? "bg-white text-[#14181c] shadow-sm" : "text-[#52524e]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`min-h-[38px] flex-1 rounded-md transition-colors ${
              mode === "register" ? "bg-white text-[#14181c] shadow-sm" : "text-[#52524e]"
            }`}
          >
            Create account
          </button>
        </div>

        <h1 className="bk-serif text-2xl font-bold tracking-tight text-[#14181c]">
          {mode === "login" ? "Welcome back" : "Join Branchink"}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#52524e]">
          {mode === "register"
            ? "Passwords require at least 8 characters. Verification email is sent via Resend."
            : "Sign in with your Branchink email and password."}
        </p>

        {status ? (
          <div
            className={`mt-4 rounded-lg border px-3 py-2 text-xs ${
              status.kind === "error"
                ? "border-[#f0c7d3] bg-[#fcebef] text-[#881337]"
                : "border-[#c8dad6] bg-[#e8f0ee] text-[#134e4a]"
            }`}
          >
            {status.text}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === "register" ? (
            <>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[#52524e]">Full Name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[#52524e]">Handle</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="your-handle"
                  required
                  className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none"
                />
              </label>
            </>
          ) : null}

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[#52524e]">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[#52524e]">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none"
            />
          </label>

          <Button type="submit" disabled={busy} className="mt-2 w-full">
            {busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>

        <p className="mt-5 text-center text-[11px] text-[#73706a]">
          GitHub and Google OAuth (free tiers) enable automatically once added to <code className="font-mono">.env</code>.
        </p>
      </Card>
    </div>
  );
}
