"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Button, Card } from "@branchink/ui";
import { BotTrapField, TurnstileWidget } from "@/components/BotGuardFields";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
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
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        website,
        formLoadedAt: loadedAtRef.current,
        turnstileToken: turnstileToken || undefined,
      }),
    });
    const data = (await res.json()) as { error?: string; message?: string };
    setBusy(false);

    if (!res.ok) {
      setResetSignal((n) => n + 1);
      setStatus({ kind: "error", text: data.error ?? "Unable to send reset link." });
      return;
    }

    setStatus({
      kind: "ok",
      text: data.message ?? "If an account exists for that email, a password reset link has been sent.",
    });
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <Card className="p-6 sm:p-7">
        <h1 className="bk-serif text-2xl font-bold tracking-tight text-[#14181c] dark:text-[#f7f5f0]">
          Reset your password
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#52524e] dark:text-[#9aa4ae]">
          Enter your email address and we will send you a link to choose a new password.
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

          <TurnstileWidget
            action="forgot_password"
            onToken={setTurnstileToken}
            resetSignal={resetSignal}
          />

          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Sending..." : "Send reset link"}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-[#52524e] dark:text-[#9aa4ae]">
          <Link href="/auth" className="font-medium text-[#134e4a] hover:underline dark:text-[#2dd4bf]">
            Back to sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
