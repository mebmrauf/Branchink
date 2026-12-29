"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { startAuthentication } from "@simplewebauthn/browser";
import type { PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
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
  initialTwoFactor = false,
}: {
  githubEnabled: boolean;
  initialError: string | null;
  initialTwoFactor?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [twoFactorStep, setTwoFactorStep] = useState(initialTwoFactor);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleCheck, setHandleCheck] = useState<
    | { state: "idle" }
    | { state: "checking" }
    | { state: "available"; text: string }
    | { state: "unavailable"; text: string }
  >({ state: "idle" });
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

  useEffect(() => {
    if (mode !== "register") {
      setHandleCheck({ state: "idle" });
      return;
    }
    const trimmed = handle.trim().toLowerCase();
    if (!trimmed) {
      setHandleCheck({ state: "idle" });
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setHandleCheck({ state: "checking" });
      fetch(`/api/auth/check-handle?handle=${encodeURIComponent(trimmed)}`, {
        cache: "no-store",
      })
        .then((r) => r.json())
        .then((data: { available?: boolean; reason?: string }) => {
          if (cancelled) return;
          if (data.available) {
            setHandleCheck({ state: "available", text: `@${trimmed} is available` });
          } else {
            setHandleCheck({
              state: "unavailable",
              text: data.reason ?? `@${trimmed} is already taken.`,
            });
          }
        })
        .catch(() => {
          if (!cancelled) setHandleCheck({ state: "idle" });
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [handle, mode]);

  async function handlePasskeyLogin() {
    setBusy(true);
    setStatus(null);
    try {
      const optRes = await fetch("/api/auth/passkey/options", { method: "POST" });
      const optData = (await optRes.json()) as PublicKeyCredentialRequestOptionsJSON & { error?: string };
      if (!optRes.ok) {
        throw new Error(optData.error ?? "Passkey sign-in unavailable.");
      }
      const assertion = await startAuthentication({ optionsJSON: optData });
      const verRes = await fetch("/api/auth/passkey/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ response: assertion }),
      });
      const verData = (await verRes.json()) as { error?: string };
      if (!verRes.ok) {
        throw new Error(verData.error ?? "Passkey verification failed.");
      }
      setStatus({ kind: "ok", text: "Signed in. Redirecting..." });
      router.refresh();
      router.push("/");
    } catch (err) {
      setStatus({
        kind: "error",
        text: err instanceof Error ? err.message : "Passkey sign-in was cancelled or failed.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleTwoFactorSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/auth/2fa/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: twoFactorCode }),
    });
    const data = (await res.json()) as { error?: string; usedRecoveryCode?: boolean };
    setBusy(false);
    if (!res.ok) {
      setStatus({ kind: "error", text: data.error ?? "Invalid verification code." });
      return;
    }
    setStatus({
      kind: "ok",
      text: data.usedRecoveryCode
        ? "Signed in with recovery code. Redirecting..."
        : "Signed in. Redirecting...",
    });
    router.refresh();
    router.push("/");
  }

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
    const data = (await res.json()) as { error?: string; message?: string; requiresTwoFactor?: boolean };
    setBusy(false);

    if (!res.ok) {
      setResetSignal((n) => n + 1);
      setStatus({ kind: "error", text: data.error ?? "Authentication failed." });
      return;
    }

    if (data.requiresTwoFactor) {
      setTwoFactorStep(true);
      setTwoFactorCode("");
      setStatus({ kind: "ok", text: "Enter the 6-digit code from your authenticator app." });
      return;
    }

    setStatus({ kind: "ok", text: data.message ?? "Signed in. Redirecting..." });
    router.refresh();
    router.push("/");
  }

  if (twoFactorStep) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
        <Card className="p-6 sm:p-8">
          <h1 className="bk-serif text-[1.75rem] font-bold tracking-tight text-[#111827] dark:text-[#f3f4f6]">
            Two-factor verification
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#4b5563] dark:text-[#94a3b8]">
            Enter the 6-digit code from your authenticator app, or one of your saved recovery codes.
          </p>

          {status ? (
            <div
              className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs ${
                status.kind === "error"
                  ? "border-[#fecdd3] bg-[#fff1f2] text-[#be123c] dark:border-[#7f1d1d] dark:bg-[#4c0519]/40 dark:text-[#fecdd3]"
                  : "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#99f6e4]"
              }`}
            >
              {status.text}
            </div>
          ) : null}

          <form onSubmit={(e) => void handleTwoFactorSubmit(e)} className="mt-5 space-y-4">
            <label className="flex flex-col gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">
                Verification or recovery code
              </span>
              <input
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value)}
                autoComplete="one-time-code"
                placeholder="123456 or XXXX-XXXX"
                required
                className="min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 font-mono text-sm tracking-wider text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
              />
            </label>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Verifying..." : "Verify & sign in"}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => {
              setTwoFactorStep(false);
              setTwoFactorCode("");
              setStatus(null);
            }}
            className="mt-4 w-full cursor-pointer text-center text-xs font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]"
          >
            Back to sign in
          </button>
        </Card>
      </div>
    );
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
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs ${
              status.kind === "error"
                ? "border-[#fecdd3] bg-[#fff1f2] text-[#be123c] dark:border-[#7f1d1d] dark:bg-[#4c0519]/40 dark:text-[#fecdd3]"
                : "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#99f6e4]"
            }`}
          >
            {status.text}
          </div>
        ) : null}

        {hasOAuth || mode === "login" ? (
          <div className="mt-5 space-y-2.5">
            {githubEnabled ? (
              <a
                href="/api/auth/oauth/github/start"
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#e2e5ea] bg-white px-4 text-sm font-semibold text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.25 5.67.41.35.78 1.05.78 2.12v3.14c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                </svg>
                Continue with GitHub
              </a>
            ) : null}
            {mode === "login" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePasskeyLogin()}
                className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#e2e5ea] bg-white px-4 text-sm font-semibold text-[#111827] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-[#f3f4f6] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="8" cy="15" r="4" />
                  <path d="m10.85 12.15 8.15-8.15" />
                  <path d="m16 7 3 3" />
                  <path d="m19 4 2 2" />
                </svg>
                Sign in with Passkey
              </button>
            ) : null}
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#e5e7eb] dark:border-[#222c38]" />
              </div>
              <div className="relative flex justify-center text-[11px] font-medium uppercase tracking-[0.1em]">
                <span className="bg-white px-2.5 text-[#6b7280] dark:bg-[#121820] dark:text-[#94a3b8]">or</span>
              </div>
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <BotTrapField value={website} onChange={setWebsite} />

          {mode === "register" ? (
            <>
              <label className="flex flex-col gap-2 text-xs">
                <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Full Name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
                />
              </label>
              <label className="flex flex-col gap-2 text-xs">
                <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Handle</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase())}
                  placeholder="your-handle"
                  required
                  className="min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
                />
                {handleCheck.state === "checking" ? (
                  <span className="text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                    Checking availability...
                  </span>
                ) : handleCheck.state === "available" ? (
                  <span className="text-[11px] font-medium text-[#0f766e] dark:text-[#5eead4]">
                    {handleCheck.text}
                  </span>
                ) : handleCheck.state === "unavailable" ? (
                  <span className="text-[11px] font-medium text-[#be123c] dark:text-[#fda4af]">
                    {handleCheck.text}
                  </span>
                ) : null}
              </label>
            </>
          ) : null}

          <label className="flex flex-col gap-2 text-xs">
            <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
            />
          </label>

          <label className="flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Password</span>
              {mode === "login" ? (
                <Link href="/forgot-password" className="font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]">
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
              className="min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
            />
          </label>

          <TurnstileWidget
            action={mode === "register" ? "signup" : "login"}
            onToken={setTurnstileToken}
            resetSignal={resetSignal}
          />

          <Button
            type="submit"
            disabled={busy || (mode === "register" && (handleCheck.state === "unavailable" || handleCheck.state === "checking"))}
            className="mt-2 w-full"
          >
            {busy ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
