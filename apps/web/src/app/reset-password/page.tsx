"use client";

import Link from "next/link";
import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Card } from "@branchink/ui";
import { BotTrapField, TurnstileWidget } from "@/components/BotGuardFields";

function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [website, setWebsite] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const loadedAtRef = useRef(Date.now());
  const [status, setStatus] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setStatus({ kind: "error", text: "Passwords do not match." });
      return;
    }
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        password,
        website,
        formLoadedAt: loadedAtRef.current,
        turnstileToken: turnstileToken || undefined,
      }),
    });
    const data = (await res.json()) as { error?: string; message?: string };
    setBusy(false);
    if (!res.ok) {
      setResetSignal((n) => n + 1);
      setStatus({ kind: "error", text: data.error ?? "Could not reset password." });
      return;
    }
    setStatus({ kind: "ok", text: data.message ?? "Password updated." });
    setTimeout(() => router.push("/auth"), 1200);
  }

  return (
    <Card className="p-6 sm:p-7">
      <h1 className="bk-serif text-2xl font-bold tracking-tight text-[#14181c] dark:text-[#f7f5f0]">
        Choose a new password
      </h1>
      <p className="mt-1 text-xs leading-relaxed text-[#52524e] dark:text-[#9aa4ae]">
        Enter a new password of at least 8 characters.
      </p>

      {!token ? (
        <div className="mt-4 rounded-lg border border-[#f0c7d3] bg-[#fcebef] px-3 py-2 text-xs text-[#881337] dark:border-[#7f1d1d] dark:bg-[#2a1216] dark:text-[#fecdd3]">
          Missing password reset token. Request a new link from the forgot password page.
        </div>
      ) : null}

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
          <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">New Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Confirm Password</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            className="w-full min-h-[42px] rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
          />
        </label>

        <TurnstileWidget
          action="reset_password"
          onToken={setTurnstileToken}
          resetSignal={resetSignal}
        />

        <Button type="submit" disabled={busy || !token} className="w-full">
          {busy ? "Updating..." : "Update password"}
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-[#52524e] dark:text-[#9aa4ae]">
        <Link href="/auth" className="font-medium text-[#134e4a] hover:underline dark:text-[#2dd4bf]">
          Back to sign in
        </Link>
      </p>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <Suspense fallback={<Card className="p-6 text-xs text-[#73706a]">Loading...</Card>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
