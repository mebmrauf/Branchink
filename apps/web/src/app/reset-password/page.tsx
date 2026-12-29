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
    <Card className="p-6 sm:p-8">
      <h1 className="bk-serif text-2xl font-bold tracking-tight text-[#111827] dark:text-[#f3f4f6]">
        Choose a new password
      </h1>
      <p className="mt-1 text-xs leading-relaxed text-[#4b5563] dark:text-[#94a3b8]">
        Enter a new password of at least 8 characters.
      </p>

      {!token ? (
        <div className="mt-4 rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-xs text-[#be123c] dark:border-[#7f1d1d] dark:bg-[#4c0519]/40 dark:text-[#fecdd3]">
          Missing password reset token. Request a new link from the forgot password page.
        </div>
      ) : null}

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

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <BotTrapField value={website} onChange={setWebsite} />

        <label className="flex flex-col gap-2 text-xs">
          <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">New Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            className="min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
          />
        </label>

        <label className="flex flex-col gap-2 text-xs">
          <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Confirm Password</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            className="min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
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

      <p className="mt-5 text-center text-xs text-[#6b7280] dark:text-[#94a3b8]">
        <Link href="/auth" className="font-semibold text-[#0f766e] hover:underline dark:text-[#2dd4bf]">
          Back to sign in
        </Link>
      </p>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <Suspense fallback={<Card className="p-6 text-xs text-[#6b7280] dark:text-[#94a3b8]">Loading...</Card>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
