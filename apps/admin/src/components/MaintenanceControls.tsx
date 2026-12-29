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
    <section className="rounded-xl border border-[#252e38] bg-[#171d23] p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[#f7f5f0]">Email Outbox &amp; Maintenance</h2>
          <p className="mt-1 text-xs text-[#9aa4ae] tabular-nums">
            Pending: <strong className="text-[#fde68a]">{pendingEmails}</strong> · Failed:{" "}
            <strong className="text-[#fecdd3]">{failedEmails}</strong> · Sent:{" "}
            <strong className="text-[#99f6e4]">{sentEmails}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void trigger("retry_outbox")}
            className="rounded-lg border border-[#134e4a] bg-[#0f2927] px-3 py-1.5 text-xs font-medium text-[#99f6e4] hover:bg-[#134e4a] disabled:opacity-50"
          >
            {busy === "retry_outbox" ? "Retrying..." : "Retry queued emails"}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void trigger("cleanup_expired")}
            className="rounded-lg border border-[#2f3a47] bg-[#101418] px-3 py-1.5 text-xs font-medium text-[#e7e5e0] hover:bg-[#1d252e] disabled:opacity-50"
          >
            {busy === "cleanup_expired" ? "Cleaning..." : "Purge expired rows"}
          </button>
        </div>
      </div>
      {note ? <p className="mt-2.5 text-xs text-[#2dd4bf]">{note}</p> : null}
    </section>
  );
}
