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
      ? "border-[#9f1239] bg-[#4c0519]/40 text-[#fda4af] hover:bg-[#881337] hover:text-white"
      : tone === "pine"
      ? "border-[#115e59] bg-[#042f2e]/70 text-[#5eead4] hover:bg-[#0f766e] hover:text-white"
      : "border-[#2a3441] bg-[#161e27] text-[#cbd5e1] hover:bg-[#1e2936] hover:text-[#f3f4f6]";

  return (
    <button
      type="button"
      disabled={busy}
      onClick={runAction}
      className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50 ${classes}`}
    >
      {busy ? "..." : label}
    </button>
  );
}
