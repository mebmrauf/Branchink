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
    <div className="border-b border-[#efd6b0] bg-[#fdf4e7] text-[#9a3412] dark:border-[#78350f] dark:bg-[#271709] dark:text-[#fde68a]">
      <div className="bk-container flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
        <span>
          Verify <strong>{email}</strong> to publish posts, comment, propose patches, and fork essays.
        </span>
        <div className="flex items-center gap-3">
          {message ? <span className="font-medium">{message}</span> : null}
          <button
            type="button"
            onClick={resend}
            disabled={busy}
            className="rounded-md border border-[#d97706]/50 bg-white/80 px-2.5 py-1 font-medium hover:bg-white disabled:opacity-50 dark:bg-[#101418] dark:hover:bg-[#171d23]"
          >
            {busy ? "Sending..." : "Resend verification email"}
          </button>
        </div>
      </div>
    </div>
  );
}
