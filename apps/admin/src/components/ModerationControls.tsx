"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ModerationActionButton({
  action,
  targetId,
  label,
  tone = "neutral",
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
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function runAction() {
    const reason = window.prompt(`Reason for "${label}":`, `${label} via Admin Console`);
    if (!reason || reason.trim().length < 3) return;
    setBusy(true);
    const res = await fetch("/api/moderation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, targetId, reason: reason.trim() }),
    });
    setBusy(false);
    if (res.ok) {
      router.refresh();
    } else {
      const data = (await res.json()) as { error?: string };
      window.alert(data.error ?? "Moderation action failed.");
    }
  }

  const classes =
    tone === "danger"
      ? "border-[#7f1d1d] bg-[#2a1216] text-[#fecdd3] hover:bg-[#3f1920]"
      : tone === "pine"
      ? "border-[#134e4a] bg-[#0f2927] text-[#99f6e4] hover:bg-[#134e4a]"
      : "border-[#2f3a47] bg-[#101418] text-[#c5ccd4] hover:bg-[#1d252e]";

  return (
    <button
      type="button"
      disabled={busy}
      onClick={runAction}
      className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 ${classes}`}
    >
      {busy ? "..." : label}
    </button>
  );
}
