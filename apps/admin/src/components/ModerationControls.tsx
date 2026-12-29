"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function ModerationActionButton({
  action,
  targetId,
  label,
  tone = "neutral",
  onSuccess,
}: {
  action:
    | "remove_post"
    | "restore_post"
    | "suspend_user"
    | "ban_user"
    | "activate_user"
    | "resolve_report"
    | "dismiss_report";
  targetId: string;
  label: string;
  tone?: "neutral" | "danger" | "pine";
  onSuccess?: (reason: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy]);

  async function submitAction(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError("Please share at least 3 characters of feedback.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, targetId, reason: trimmed }),
    });
    setBusy(false);
    if (res.ok) {
      setOpen(false);
      setReason("");
      if (onSuccess) onSuccess(trimmed);
      else router.refresh();
    } else {
      const data = (await res.json()) as { error?: string };
      setError(data.error ?? "Moderation action failed.");
    }
  }

  const classes =
    tone === "danger"
      ? "border-[#fecdd3] bg-[#fff1f2] text-[#be123c] hover:bg-[#e11d48] hover:text-white dark:border-[#9f1239] dark:bg-[#4c0519]/40 dark:text-[#fda4af] dark:hover:bg-[#881337] dark:hover:text-white"
      : tone === "pine"
      ? "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] hover:bg-[#0f766e] hover:text-white dark:border-[#115e59] dark:bg-[#042f2e]/70 dark:text-[#5eead4] dark:hover:bg-[#0f766e] dark:hover:text-white"
      : "border-[#e2e5ea] bg-white text-[#374151] hover:bg-[#f3f4f6] hover:text-[#111827] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#cbd5e1] dark:hover:bg-[#1e2936] dark:hover:text-[#f3f4f6]";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className={`inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-colors ${classes}`}
      >
        {label}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Confirm ${label}`}
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) setOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs dark:bg-black/70"
        >
          <form
            onSubmit={submitAction}
            className="w-full max-w-md rounded-2xl border border-[#e5e7eb] bg-white p-5 text-left shadow-2xl space-y-4 dark:border-[#222c38] dark:bg-[#121820]"
          >
            <div>
              <h3 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">{label}</h3>
              <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                Write clear feedback explaining this decision. For post actions, the author sees this note in-app.
              </p>
            </div>

            {error ? (
              <p className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-2 text-xs text-[#be123c] dark:border-[#7f1d1d] dark:bg-[#4c0519]/40 dark:text-[#fecdd3]">
                {error}
              </p>
            ) : null}

            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              required
              autoFocus
              minLength={3}
              maxLength={280}
              placeholder="Explain why this action was taken and what to update..."
              className="w-full rounded-xl border border-[#e2e5ea] bg-[#f9fafb] p-3 text-xs text-[#111827] placeholder:text-[#6b7280] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20"
            />

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#6b7280] tabular-nums dark:text-[#64748b]">
                {reason.length}/280
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setOpen(false)}
                  className="min-h-[38px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-xs font-semibold text-[#374151] hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#cbd5e1] dark:hover:bg-[#1e2936]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className={`min-h-[38px] cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${classes}`}
                >
                  {busy ? "Saving..." : `Confirm ${label}`}
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
