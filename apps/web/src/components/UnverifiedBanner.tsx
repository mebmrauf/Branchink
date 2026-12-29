"use client";

import { useState } from "react";

export function UnverifiedBanner({ email }: { email: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function resend() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await res.json()) as { message?: string; error?: string };
      setMessage(res.ok ? data.message ?? "Verification email sent." : data.error ?? "Could not resend right now.");
    } catch {
      setMessage("Could not resend right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-b border-[#fde68a] bg-[#fffbeb] text-[#b45309] dark:border-[#92400e] dark:bg-[#451a03]/40 dark:text-[#fcd34d]">
      <div className="bk-container flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
        <span>
          Verify <strong>{email}</strong> to publish posts, comment, propose patches, and fork essays.
        </span>
        <div className="flex items-center gap-3">
          {message ? <span className="font-semibold">{message}</span> : null}
          <button
            type="button"
            onClick={resend}
            disabled={busy}
            className="cursor-pointer rounded-xl border border-[#f59e0b]/50 bg-white px-3 py-1 font-semibold transition-colors hover:bg-[#fef3c7] disabled:opacity-50 dark:bg-[#121820] dark:hover:bg-[#161e27]"
          >
            {busy ? "Sending..." : "Resend verification email"}
          </button>
        </div>
      </div>
    </div>
  );
}
