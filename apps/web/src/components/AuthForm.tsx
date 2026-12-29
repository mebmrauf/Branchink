"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "@branchink/ui";
import { BotTrapField, TurnstileWidget } from "@/components/BotGuardFields";

const OAUTH_ERROR_TEXT: Record<string, string> = {
  oauth_unavailable: "GitHub sign-in is not available right now. Use email and password instead.",
  oauth_state_invalid: "Sign-in session expired or did not match. Please try again.",
  github_verified_email_required: "Your GitHub account needs a verified email address to sign in.",
  account_banned: "Your account has been banned from BranchInk.",
  account_suspended: "Your account is currently suspended.",
};

export function AuthForm({
  githubEnabled,
  initialError,
}: {
  githubEnabled: boolean;
  initialError: string | null;
}) {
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
  const [status, setStatus] = useState<{ kind: "error" | "ok"; text: string } | null>(
    initialError ? { kind: "error", text: OAUTH_ERROR_TEXT[initialError] ?? "Unable to sign in with that provider." } : null
  );
  const [busy, setBusy] = useState(false);

  const hasOAuth = githubEnabled;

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
      <Card className="p-6 sm:p-8">
        <div className="mb-6 flex rounded-xl border border-[#e5e7eb] bg-[#f3f4f6] p-1 text-sm font-semibold dark:border-[#222c38] dark:bg-[#0b0f14]">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              loadedAtRef.current = Date.now();
              setStatus(null);
            }}
            className={`min-h-[38px] flex-1 cursor-pointer rounded-lg transition-all ${
              mode === "login"
                ? "bg-white text-[#111827] shadow-sm dark:bg-[#161e27] dark:text-[#f3f4f6]"
                : "text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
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
            className={`min-h-[38px] flex-1 cursor-pointer rounded-lg transition-all ${
              mode === "register"
                ? "bg-white text-[#111827] shadow-sm dark:bg-[#161e27] dark:text-[#f3f4f6]"
                : "text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
            }`}
          >
            Create account
          </button>
        </div>

        <h1 className="bk-serif text-[1.75rem] font-bold tracking-tight text-[#111827] dark:text-[#f3f4f6]">
          {mode === "login" ? "Welcome back" : "Join BranchInk"}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#4b5563] dark:text-[#94a3b8]">
          {mode === "register"
            ? "Use at least 8 characters for your password. We will send a quick verification link."
            : "Sign in to write posts, suggest edits, bookmark, and follow authors."}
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

        {hasOAuth ? (
          <div className="mt-5 space-y-2.5">
            {githubEnabled ? (
              <a
                href="/api/auth/oauth/github/start"
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#d6d1c7] bg-white px-4 text-sm font-medium text-[#14181c] transition-colors hover:bg-[#efece6] dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0] dark:hover:bg-[#1f2933]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.25 5.67.41.35.78 1.05.78 2.12v3.14c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                </svg>
                Continue with GitHub
              </a>
            ) : null}
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#e4e0d8] dark:border-[#252e38]" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase tracking-[0.1em]">
                <span className="bg-white px-2 text-[#73706a] dark:bg-[#171d23] dark:text-[#9aa4ae]">or</span>
              </div>
            </div>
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
