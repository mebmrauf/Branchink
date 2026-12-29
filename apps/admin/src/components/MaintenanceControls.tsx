"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function MaintenanceControls({
  pendingEmails,
  failedEmails,
  sentEmails,
}: {
  pendingEmails: number;
  failedEmails: number;
  sentEmails: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function trigger(action: "retry_outbox" | "cleanup_expired") {
    setBusy(action);
    setNote(null);
    const res = await fetch("/api/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = (await res.json()) as {
      error?: string;
      summary?: { processed: number; sent: number; retried: number; failed: number };
      cleanup?: {
        expiredVerificationTokens: number;
        expiredResetTokens: number;
        expiredRateLimits: number;
        oldSentEmails: number;
      };
    };
    setBusy(null);

    if (!res.ok) {
      setNote(data.error ?? "Operation failed.");
      return;
    }

    if (data.summary) {
      setNote(
        `Processed ${data.summary.processed}: ${data.summary.sent} sent, ${data.summary.retried} retried, ${data.summary.failed} failed.`
      );
    } else if (data.cleanup) {
      setNote(
        `Cleaned ${data.cleanup.expiredVerificationTokens + data.cleanup.expiredResetTokens} tokens, ${data.cleanup.expiredRateLimits} rate limits, ${data.cleanup.oldSentEmails} old emails.`
      );
    }
    router.refresh();
  }

  return (
    <section className="rounded-2xl border border-[#222c38] bg-[#121820] p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#f3f4f6]">Email Queue &amp; Cleanup</h2>
          <p className="mt-1 text-xs text-[#94a3b8] tabular-nums">
            Pending: <strong className="text-[#fcd34d]">{pendingEmails}</strong> · Failed:{" "}
            <strong className="text-[#fda4af]">{failedEmails}</strong> · Sent:{" "}
            <strong className="text-[#5eead4]">{sentEmails}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void trigger("retry_outbox")}
            className="min-h-[36px] cursor-pointer rounded-xl border border-[#115e59] bg-[#042f2e] px-3.5 py-1.5 text-xs font-semibold text-[#5eead4] transition-colors hover:bg-[#0f766e] hover:text-white disabled:opacity-50"
          >
            {busy === "retry_outbox" ? "Retrying..." : "Retry emails"}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void trigger("cleanup_expired")}
            className="min-h-[36px] cursor-pointer rounded-xl border border-[#2a3441] bg-[#161e27] px-3.5 py-1.5 text-xs font-semibold text-[#f3f4f6] transition-colors hover:bg-[#1e2936] disabled:opacity-50"
          >
            {busy === "cleanup_expired" ? "Cleaning..." : "Clean expired data"}
          </button>
        </div>
      </div>
      {note ? <p className="mt-3 text-xs text-[#5eead4]">{note}</p> : null}
    </section>
  );
}
