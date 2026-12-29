"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { startAuthentication } from "@simplewebauthn/browser";
import type { PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import { Logo } from "@branchink/ui";
import { AdminThemeToggle } from "@/components/AdminThemeToggle";

export default function AdminLoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"credentials" | "2fa">("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const inputClass =
    "min-h-[44px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    if (step === "2fa") {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: twoFactorCode }),
      });
      const data = (await res.json()) as { error?: string };
      setBusy(false);
      if (!res.ok) {
        setError(data.error ?? "Invalid verification code.");
        return;
      }
      router.push("/");
      router.refresh();
      return;
    }

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as { error?: string; requiresTwoFactor?: boolean };
    setBusy(false);

    if (!res.ok) {
      setError(data.error ?? "Sign in failed.");
      return;
    }

    if (data.requiresTwoFactor) {
      setStep("2fa");
      setTwoFactorCode("");
      return;
    }

    router.push("/");
    router.refresh();
  }

  async function handlePasskeyLogin() {
    setBusy(true);
    setError(null);
    try {
      const optRes = await fetch("/api/auth/passkey/options", { method: "POST" });
      const optData = (await optRes.json()) as PublicKeyCredentialRequestOptionsJSON & {
        error?: string;
      };
      if (!optRes.ok) {
        throw new Error(optData.error ?? "Could not start passkey sign-in.");
      }
      const assertion = await startAuthentication({ optionsJSON: optData });
      const verRes = await fetch("/api/auth/passkey/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ response: assertion }),
      });
      const verData = (await verRes.json()) as { error?: string };
      if (!verRes.ok) {
        throw new Error(verData.error ?? "Passkey sign-in failed.");
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey sign-in was cancelled.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12 sm:px-6">
      <div className="fixed top-4 right-4 z-20">
        <AdminThemeToggle />
      </div>

      <div className="w-full max-w-sm rounded-2xl border border-[#e5e7eb] bg-white p-7 sm:p-8 shadow-[0_12px_40px_rgba(15,23,42,0.08)] dark:border-[#222c38] dark:bg-[#121820] dark:shadow-[0_12px_40px_rgba(0,0,0,0.4)]">
        <div className="mb-7">
          <Logo subtitle="Admin Console" />
        </div>

        <h1 className="bk-heading text-xl font-bold text-[#111827] dark:text-[#f3f4f6]">
          {step === "2fa" ? "Two-factor verification" : "Sign in"}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#6b7280] dark:text-[#94a3b8]">
          {step === "2fa"
            ? "Enter the 6-digit code from your authenticator app or a recovery code."
            : "Use your administrator credentials or passkey to continue."}
        </p>

        {error ? (
          <div className="mt-4 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-xs text-[#be123c] dark:border-[#7f1d1d] dark:bg-[#4c0519]/40 dark:text-[#fecdd3]">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {step === "2fa" ? (
            <label className="flex flex-col gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">
                Verification code
              </span>
              <input
                type="text"
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value)}
                required
                autoFocus
                autoComplete="one-time-code"
                placeholder="123456 or ABCD-EFGH"
                className={`${inputClass} font-mono tracking-wider`}
              />
            </label>
          ) : (
            <>
              <label className="flex flex-col gap-2 text-xs">
                <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="admin@example.com"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-2 text-xs">
                <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className={inputClass}
                />
              </label>
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] w-full cursor-pointer rounded-xl bg-[#0f766e] py-2.5 text-sm font-semibold text-white transition-all hover:bg-[#0d9488] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf] dark:focus-visible:ring-[#2dd4bf]"
          >
            {busy ? "Please wait..." : step === "2fa" ? "Verify & sign in" : "Sign in"}
          </button>

          {step === "credentials" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePasskeyLogin()}
              className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#e2e5ea] bg-white px-4 py-2 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#f3f4f6] disabled:opacity-50 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="8" cy="15" r="4" />
                <path d="m10.85 12.15 8.15-8.15M16 7l3 3M19 4l2 2" />
              </svg>
              Sign in with Passkey
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setStep("credentials");
                setError(null);
                setTwoFactorCode("");
              }}
              className="min-h-[38px] w-full cursor-pointer rounded-xl text-xs font-semibold text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
            >
              Back to password sign-in
            </button>
          )}
        </form>
      </div>
    </main>
  );
}
