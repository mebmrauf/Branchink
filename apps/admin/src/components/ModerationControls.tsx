"use client";

import { useState } from "react";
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
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      if (onSuccess) onSuccess();
      else router.refresh();
    } else {
      const data = (await res.json()) as { error?: string };
      setError(data.error ?? "Moderation action failed.");
    }
  }

  const classes =
    tone === "danger"
      ? "border-[#9f1239] bg-[#4c0519]/40 text-[#fda4af] hover:bg-[#881337] hover:text-white"
      : tone === "pine"
      ? "border-[#115e59] bg-[#042f2e]/70 text-[#5eead4] hover:bg-[#0f766e] hover:text-white"
      : "border-[#2a3441] bg-[#161e27] text-[#cbd5e1] hover:bg-[#1e2936] hover:text-[#f3f4f6]";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${classes}`}
      >
        {label}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Confirm ${label}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={submitAction}
            className="w-full max-w-md rounded-2xl border border-[#222c38] bg-[#121820] p-5 text-left shadow-2xl space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-[#f3f4f6]">{label}</h3>
              <p className="mt-1 text-xs text-[#94a3b8]">
                Write clear feedback explaining this decision. For post actions, the author sees this note in-app.
              </p>
            </div>

            {error ? (
              <p className="rounded-lg border border-[#7f1d1d] bg-[#4c0519]/40 px-3 py-2 text-xs text-[#fecdd3]">
                {error}
              </p>
            ) : null}

            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              required
              minLength={3}
              maxLength={280}
              placeholder="Explain why this action was taken and what to update..."
              className="w-full rounded-xl border border-[#2a3441] bg-[#0b0f14] p-3 text-xs text-[#f3f4f6] placeholder:text-[#64748b] focus:border-[#2dd4bf] focus:outline-none focus:ring-2 focus:ring-[#2dd4bf]/20"
            />

            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-[#64748b] tabular-nums">{reason.length}/280</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setOpen(false)}
                  className="cursor-pointer rounded-xl border border-[#2a3441] bg-[#161e27] px-3.5 py-2 text-xs font-semibold text-[#cbd5e1] hover:bg-[#1e2936]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${classes}`}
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
