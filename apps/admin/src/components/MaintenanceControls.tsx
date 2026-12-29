"use client";

import { useState } from "react";

export function MaintenanceControls({
  pendingEmails,
  failedEmails,
  sentEmails,
}: {
  pendingEmails: number;
  failedEmails: number;
  sentEmails: number;
}) {
  const [counts, setCounts] = useState({
    pending: pendingEmails,
    failed: failedEmails,
    sent: sentEmails,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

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
      setNote({ kind: "error", text: data.error ?? "Operation failed." });
      return;
    }

    if (data.summary) {
      setCounts((prev) => ({
        pending: Math.max(0, prev.pending - data.summary!.sent - data.summary!.failed),
        failed: Math.max(0, prev.failed + data.summary!.failed),
        sent: prev.sent + data.summary!.sent,
      }));
      setNote({
        kind: "ok",
        text: `Processed ${data.summary.processed}: ${data.summary.sent} sent, ${data.summary.retried} retried, ${data.summary.failed} failed.`,
      });
    } else if (data.cleanup) {
      setCounts((prev) => ({
        ...prev,
        sent: Math.max(0, prev.sent - data.cleanup!.oldSentEmails),
      }));
      setNote({
        kind: "ok",
        text: `Cleaned ${data.cleanup.expiredVerificationTokens + data.cleanup.expiredResetTokens} tokens, ${data.cleanup.expiredRateLimits} rate limits, ${data.cleanup.oldSentEmails} old emails.`,
      });
    }
  }

  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:p-6 dark:border-[#222c38] dark:bg-[#121820]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">
            Email Queue &amp; Cleanup
          </h2>
          <p className="mt-1 text-xs text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
            Pending: <strong className="text-[#92400e] dark:text-[#fcd34d]">{counts.pending}</strong>{" "}
            · Failed: <strong className="text-[#be123c] dark:text-[#fda4af]">{counts.failed}</strong>{" "}
            · Sent: <strong className="text-[#0f766e] dark:text-[#5eead4]">{counts.sent}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void trigger("retry_outbox")}
            className="min-h-[38px] cursor-pointer rounded-xl border border-[#99f6e4] bg-[#f0fdfa] px-3.5 py-1.5 text-xs font-semibold text-[#0f766e] transition-colors hover:bg-[#0f766e] hover:text-white disabled:opacity-50 dark:border-[#115e59] dark:bg-[#042f2e] dark:text-[#5eead4] dark:hover:bg-[#0f766e] dark:hover:text-white"
          >
            {busy === "retry_outbox" ? "Retrying..." : "Retry emails"}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void trigger("cleanup_expired")}
            className="min-h-[38px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#f3f4f6] disabled:opacity-50 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
          >
            {busy === "cleanup_expired" ? "Cleaning..." : "Clean expired data"}
          </button>
        </div>
      </div>
      {note ? (
        <p
          className={`mt-3 text-xs font-medium ${
            note.kind === "error"
              ? "text-[#be123c] dark:text-[#fda4af]"
              : "text-[#0f766e] dark:text-[#5eead4]"
          }`}
        >
          {note.text}
        </p>
      ) : null}
    </section>
  );
}
