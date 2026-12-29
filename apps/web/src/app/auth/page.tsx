"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "@branchink/ui";
import { BotTrapField, TurnstileWidget } from "@/components/BotGuardFields";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [website, setWebsite] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const loadedAtRef = useRef(Date.now());
  const [status, setStatus] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);

    const payload =
      mode === "register"
        ? { name, handle, email, password, website, formLoadedAt: loadedAtRef.current, turnstileToken: turnstileToken || undefined }
        : { email, password, website, formLoadedAt: loadedAtRef.current, turnstileToken: turnstileToken || undefined };

    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { error?: string; message?: string };
    setBusy(false);

    if (!res.ok) {
      setResetSignal((n) => n + 1);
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
        <div className="mb-6 flex rounded-lg border border-[#e4e0d8] bg-[#efece6] p-1 text-sm font-medium dark:border-[#252e38] dark:bg-[#101418]">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              loadedAtRef.current = Date.now();
              setStatus(null);
            }}
            className={`min-h-[38px] flex-1 rounded-md transition-colors ${
              mode === "login"
                ? "bg-white text-[#14181c] shadow-sm dark:bg-[#1f2933] dark:text-[#f7f5f0]"
                : "text-[#52524e] dark:text-[#9aa4ae]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              loadedAtRef.current = Date.now();
              setStatus(null);
            }}
            className={`min-h-[38px] flex-1 rounded-md transition-colors ${
              mode === "register"
                ? "bg-white text-[#14181c] shadow-sm dark:bg-[#1f2933] dark:text-[#f7f5f0]"
                : "text-[#52524e] dark:text-[#9aa4ae]"
            }`}
          >
            Create account
          </button>
        </div>

        <h1 className="bk-serif text-2xl font-bold tracking-tight text-[#14181c] dark:text-[#f7f5f0]">
          {mode === "login" ? "Welcome back" : "Join BranchInk"}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#52524e] dark:text-[#9aa4ae]">
          {mode === "register"
            ? "Passwords require at least 8 characters. We will email you a verification link."
            : "Sign in with your BranchInk email and password."}
        </p>

        {status ? (
          <div
            className={`mt-4 rounded-lg border px-3 py-2 text-xs ${
              status.kind === "error"
                ? "border-[#f0c7d3] bg-[#fcebef] text-[#881337] dark:border-[#7f1d1d] dark:bg-[#2a1216] dark:text-[#fecdd3]"
                : "border-[#c8dad6] bg-[#e8f0ee] text-[#134e4a] dark:border-[#134e4a] dark:bg-[#0f2927] dark:text-[#99f6e4]"
            }`}
          >
            {status.text}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <BotTrapField value={website} onChange={setWebsite} />

          {mode === "register" ? (
            <>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Full Name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Handle</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="your-handle"
                  required
                  className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
                />
              </label>
            </>
          ) : null}

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Password</span>
              {mode === "login" ? (
                <Link href="/forgot-password" className="font-medium text-[#134e4a] hover:underline dark:text-[#2dd4bf]">
                  Forgot password?
                </Link>
              ) : null}
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
            />
          </label>

          <TurnstileWidget
            action={mode === "register" ? "signup" : "login"}
            onToken={setTurnstileToken}
            resetSignal={resetSignal}
          />

          <Button type="submit" disabled={busy} className="mt-2 w-full">
            {busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
