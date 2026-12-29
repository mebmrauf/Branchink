"use client";

import { useCallback, useEffect, useState } from "react";
import { startRegistration } from "@simplewebauthn/browser";
import type { PublicKeyCredentialCreationOptionsJSON } from "@simplewebauthn/browser";

interface PasskeyItem {
  id: string;
  name: string;
  deviceType: string | null;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export function AdminSecurityPanel() {
  const [loading, setLoading] = useState(true);
  const [platformAvailable, setPlatformAvailable] = useState(false);

  // TOTP 2FA state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [recoveryRemaining, setRecoveryRemaining] = useState(0);
  const [setupData, setSetupData] = useState<{
    secret: string;
    otpauthUri: string;
    qrSvg: string;
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [disableOpen, setDisableOpen] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [tfaMsg, setTfaMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [tfaBusy, setTfaBusy] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Passkeys state
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [passkeyName, setPasskeyName] = useState("");
  const [addingPasskey, setAddingPasskey] = useState(false);
  const [pkMsg, setPkMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pkBusy, setPkBusy] = useState(false);

  const inputClass =
    "min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-[#f9fafb] px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20";

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, pRes] = await Promise.all([
        fetch("/api/security/2fa", { cache: "no-store" }),
        fetch("/api/security/passkeys", { cache: "no-store" }),
      ]);
      if (tRes.ok) {
        const tData = (await tRes.json()) as { enabled: boolean; recoveryCodesRemaining: number };
        setTwoFactorEnabled(Boolean(tData.enabled));
        setRecoveryRemaining(tData.recoveryCodesRemaining ?? 0);
      }
      if (pRes.ok) {
        const pData = (await pRes.json()) as { passkeys: PasskeyItem[] };
        setPasskeys(pData.passkeys ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    if (
      typeof window !== "undefined" &&
      typeof window.PublicKeyCredential !== "undefined" &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === "function"
    ) {
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then((ok) => setPlatformAvailable(Boolean(ok)))
        .catch(() => setPlatformAvailable(false));
    }
  }, [loadAll]);

  async function startTwoFactorSetup() {
    setTfaBusy(true);
    setTfaMsg(null);
    setRecoveryCodes(null);
    const res = await fetch("/api/security/2fa/setup", { method: "POST" });
    const data = (await res.json()) as {
      error?: string;
      secret?: string;
      otpauthUri?: string;
      qrSvg?: string;
    };
    setTfaBusy(false);
    if (!res.ok || !data.secret || !data.qrSvg || !data.otpauthUri) {
      setTfaMsg({ kind: "error", text: data.error ?? "Could not start 2FA setup." });
      return;
    }
    setSetupData({ secret: data.secret, otpauthUri: data.otpauthUri, qrSvg: data.qrSvg });
    setVerifyCode("");
  }

  function downloadRecoveryCodes(codes: string[]) {
    const content = [
      "BranchInk Admin One-Time Recovery Codes",
      `Generated: ${new Date().toISOString().slice(0, 19).replace("T", " ")} UTC`,
      "Each code can be used once if you lose access to your authenticator app.",
      "",
      ...codes,
      "",
    ].join("\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "branchink-admin-recovery-codes.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function enableTwoFactor(e: React.FormEvent) {
    e.preventDefault();
    setTfaBusy(true);
    setTfaMsg(null);
    const res = await fetch("/api/security/2fa/enable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: verifyCode }),
    });
    const data = (await res.json()) as { error?: string; recoveryCodes?: string[] };
    setTfaBusy(false);
    if (!res.ok) {
      setTfaMsg({ kind: "error", text: data.error ?? "Could not verify code." });
      return;
    }
    setTwoFactorEnabled(true);
    setSetupData(null);
    setVerifyCode("");
    setRecoveryCodes(data.recoveryCodes ?? []);
    setRecoveryRemaining(data.recoveryCodes?.length ?? 8);
    setTfaMsg({ kind: "ok", text: "Two-factor authentication enabled. Save your recovery codes." });
  }

  async function disableTwoFactor(e: React.FormEvent) {
    e.preventDefault();
    setTfaBusy(true);
    setTfaMsg(null);
    const res = await fetch("/api/security/2fa/disable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: disableCode }),
    });
    const data = (await res.json()) as { error?: string };
    setTfaBusy(false);
    if (!res.ok) {
      setTfaMsg({ kind: "error", text: data.error ?? "Could not disable 2FA." });
      return;
    }
    setTwoFactorEnabled(false);
    setDisableOpen(false);
    setDisableCode("");
    setRecoveryCodes(null);
    setRecoveryRemaining(0);
    setTfaMsg({ kind: "ok", text: "Two-factor authentication disabled." });
  }

  async function registerPasskey(attachment?: "platform" | "cross-platform") {
    setPkBusy(true);
    setPkMsg(null);
    try {
      const optRes = await fetch("/api/security/passkeys/register/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attachment ? { attachment } : {}),
      });
      const optData = (await optRes.json()) as PublicKeyCredentialCreationOptionsJSON & {
        error?: string;
      };
      if (!optRes.ok) {
        throw new Error(optData.error ?? "Could not start passkey registration.");
      }
      const attestation = await startRegistration({ optionsJSON: optData });
      const label =
        passkeyName.trim() ||
        (attachment === "platform" ? "This device" : "Security key");

      const verRes = await fetch("/api/security/passkeys/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: label, response: attestation }),
      });
      const verData = (await verRes.json()) as { error?: string; passkey?: PasskeyItem };
      if (!verRes.ok || !verData.passkey) {
        throw new Error(verData.error ?? "Could not verify passkey.");
      }
      setPasskeys((prev) => [verData.passkey!, ...prev]);
      setPasskeyName("");
      setAddingPasskey(false);
      setPkMsg({ kind: "ok", text: `Passkey "${verData.passkey.name}" added.` });
    } catch (err) {
      setPkMsg({
        kind: "error",
        text: err instanceof Error ? err.message : "Passkey setup was cancelled or failed.",
      });
    } finally {
      setPkBusy(false);
    }
  }

  async function removePasskey(id: string) {
    setPkBusy(true);
    setPkMsg(null);
    const res = await fetch(`/api/security/passkeys/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = (await res.json()) as { error?: string };
    setPkBusy(false);
    if (!res.ok) {
      setPkMsg({ kind: "error", text: data.error ?? "Could not remove passkey." });
      return;
    }
    setPasskeys((prev) => prev.filter((p) => p.id !== id));
    setPkMsg({ kind: "ok", text: "Passkey removed." });
  }

  async function copySecret(secret: string) {
    try {
      await navigator.clipboard.writeText(secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 1800);
    } catch {
      // Ignore clipboard failures.
    }
  }

  return (
    <div className="space-y-5 w-full">
      {/* Two-Factor Authentication */}
      <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:p-6 dark:border-[#222c38] dark:bg-[#121820]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">
                Two-Factor Authentication
              </h2>
              <span
                className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  twoFactorEnabled
                    ? "border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e] dark:text-[#5eead4]"
                    : "border-[#e2e5ea] bg-[#f3f4f6] text-[#4b5563] dark:border-[#2a3441] dark:bg-[#1a222d] dark:text-[#cbd5e1]"
                }`}
              >
                {twoFactorEnabled ? "Enabled" : "Off"}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              Require a 6-digit code from your authenticator app after entering your admin password.
              {twoFactorEnabled ? ` ${recoveryRemaining} recovery codes left.` : ""}
            </p>
          </div>

          {!twoFactorEnabled && !setupData ? (
            <button
              type="button"
              disabled={loading || tfaBusy}
              onClick={() => void startTwoFactorSetup()}
              className="min-h-[38px] cursor-pointer rounded-xl bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0d9488] disabled:opacity-50 dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf]"
            >
              {tfaBusy ? "Preparing..." : "Enable 2FA"}
            </button>
          ) : twoFactorEnabled && !disableOpen ? (
            <button
              type="button"
              disabled={tfaBusy}
              onClick={() => {
                setDisableOpen(true);
                setTfaMsg(null);
              }}
              className="min-h-[38px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-50 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
            >
              Disable 2FA
            </button>
          ) : null}
        </div>

        {tfaMsg ? (
          <p
            className={`mt-3 text-xs font-medium ${
              tfaMsg.kind === "error"
                ? "text-[#be123c] dark:text-[#fda4af]"
                : "text-[#0f766e] dark:text-[#5eead4]"
            }`}
          >
            {tfaMsg.text}
          </p>
        ) : null}

        {setupData ? (
          <div className="mt-5 grid gap-5 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-4 sm:grid-cols-[auto_1fr] dark:border-[#222c38] dark:bg-[#0b0f14]">
            <div
              className="mx-auto flex h-48 w-48 items-center justify-center rounded-xl border border-[#e5e7eb] bg-white p-2 sm:mx-0"
              dangerouslySetInnerHTML={{ __html: setupData.qrSvg }}
            />
            <form onSubmit={enableTwoFactor} className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]">
                  1. Add to your authenticator app
                </p>
                <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                  On this device, open your authenticator app directly or scan the QR code from another device.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <a
                    href={setupData.otpauthUri}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#0f766e] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0d9488] dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf]"
                  >
                    Open in Authenticator app ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => void copySecret(setupData.secret)}
                    className="min-h-[38px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-3 text-xs font-semibold text-[#374151] hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#cbd5e1] dark:hover:bg-[#1e2936]"
                  >
                    {copiedSecret ? "Copied key" : "Copy setup key"}
                  </button>
                </div>
                <code className="mt-2 block break-all rounded-lg border border-[#e5e7eb] bg-white px-3 py-1.5 font-mono text-[11px] text-[#374151] dark:border-[#222c38] dark:bg-[#121820] dark:text-[#cbd5e1]">
                  {setupData.secret}
                </code>
              </div>

              <label className="flex flex-col gap-2 text-xs max-w-xs">
                <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">
                  2. Enter 6-digit code
                </span>
                <input
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="123456"
                  required
                  autoComplete="one-time-code"
                  className={`${inputClass} font-mono tracking-widest`}
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={tfaBusy}
                  className="min-h-[38px] cursor-pointer rounded-xl bg-[#0f766e] px-4 text-xs font-semibold text-white hover:bg-[#0d9488] disabled:opacity-50 dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf]"
                >
                  {tfaBusy ? "Verifying..." : "Verify & enable"}
                </button>
                <button
                  type="button"
                  disabled={tfaBusy}
                  onClick={() => setSetupData(null)}
                  className="min-h-[38px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-3.5 text-xs font-semibold text-[#374151] hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#cbd5e1] dark:hover:bg-[#1e2936]"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {recoveryCodes ? (
          <div className="mt-4 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-4 dark:border-[#92400e] dark:bg-[#451a03]/30">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold text-[#92400e] dark:text-[#fcd34d]">
                Save these one-time recovery codes in a safe place:
              </p>
              <button
                type="button"
                onClick={() => downloadRecoveryCodes(recoveryCodes)}
                className="min-h-[34px] cursor-pointer rounded-xl border border-[#fcd34d] bg-white px-3 text-xs font-semibold text-[#92400e] transition-colors hover:bg-[#fef3c7] dark:border-[#92400e] dark:bg-[#0b0f14] dark:text-[#fcd34d] dark:hover:bg-[#451a03]"
              >
                Download .txt
              </button>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {recoveryCodes.map((code) => (
                <code
                  key={code}
                  className="rounded-lg border border-[#fde68a] bg-white px-2.5 py-1.5 text-center font-mono text-xs text-[#111827] dark:border-[#78350f] dark:bg-[#0b0f14] dark:text-[#fef3c7]"
                >
                  {code}
                </code>
              ))}
            </div>
          </div>
        ) : null}

        {disableOpen ? (
          <form onSubmit={disableTwoFactor} className="mt-4 flex flex-wrap items-end gap-3 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-4 dark:border-[#222c38] dark:bg-[#0b0f14]">
            <label className="flex min-w-[200px] flex-1 flex-col gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">
                Enter 6-digit or recovery code to disable 2FA
              </span>
              <input
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                required
                placeholder="123456 or ABCD-EFGH"
                className={`${inputClass} font-mono`}
              />
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={tfaBusy}
                className="min-h-[42px] cursor-pointer rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-4 text-xs font-semibold text-[#be123c] hover:bg-[#e11d48] hover:text-white disabled:opacity-50 dark:border-[#9f1239] dark:bg-[#4c0519]/40 dark:text-[#fda4af]"
              >
                {tfaBusy ? "Disabling..." : "Confirm disable"}
              </button>
              <button
                type="button"
                disabled={tfaBusy}
                onClick={() => setDisableOpen(false)}
                className="min-h-[42px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-3.5 text-xs font-semibold text-[#374151] hover:bg-[#f3f4f6] dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#cbd5e1]"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {/* Passkeys */}
      <section className="rounded-2xl border border-[#e5e7eb] bg-white p-5 sm:p-6 dark:border-[#222c38] dark:bg-[#121820]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#111827] dark:text-[#f3f4f6]">Passkeys</h2>
            <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              Sign in with Face ID, Touch ID, Windows Hello, or a hardware security key.
            </p>
          </div>
          {!addingPasskey ? (
            <button
              type="button"
              disabled={loading || pkBusy}
              onClick={() => {
                setAddingPasskey(true);
                setPkMsg(null);
              }}
              className="min-h-[38px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-50 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
            >
              Add passkey
            </button>
          ) : null}
        </div>

        {pkMsg ? (
          <p
            className={`mt-3 text-xs font-medium ${
              pkMsg.kind === "error"
                ? "text-[#be123c] dark:text-[#fda4af]"
                : "text-[#0f766e] dark:text-[#5eead4]"
            }`}
          >
            {pkMsg.text}
          </p>
        ) : null}

        {addingPasskey ? (
          <div className="mt-4 space-y-3 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] p-4 dark:border-[#222c38] dark:bg-[#0b0f14]">
            <label className="flex flex-col gap-2 text-xs max-w-sm">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">
                Passkey label (optional)
              </span>
              <input
                value={passkeyName}
                onChange={(e) => setPasskeyName(e.target.value)}
                placeholder="e.g. MacBook Touch ID"
                className={inputClass}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {platformAvailable ? (
                <button
                  type="button"
                  disabled={pkBusy}
                  onClick={() => void registerPasskey("platform")}
                  className="min-h-[38px] cursor-pointer rounded-xl bg-[#0f766e] px-4 text-xs font-semibold text-white hover:bg-[#0d9488] disabled:opacity-50 dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf]"
                >
                  {pkBusy ? "Waiting for device..." : "Add to this device authenticator"}
                </button>
              ) : null}
              <button
                type="button"
                disabled={pkBusy}
                onClick={() => void registerPasskey(platformAvailable ? "cross-platform" : undefined)}
                className="min-h-[38px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-4 text-xs font-semibold text-[#111827] hover:bg-[#f3f4f6] disabled:opacity-50 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#f3f4f6] dark:hover:bg-[#1e2936]"
              >
                {pkBusy
                  ? "Waiting..."
                  : platformAvailable
                  ? "Use security key or another device"
                  : "Register passkey"}
              </button>
              <button
                type="button"
                disabled={pkBusy}
                onClick={() => setAddingPasskey(false)}
                className="min-h-[38px] cursor-pointer rounded-xl px-3 text-xs font-semibold text-[#6b7280] hover:text-[#111827] dark:text-[#94a3b8] dark:hover:text-[#f3f4f6]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {loading ? (
          <p className="mt-4 text-xs text-[#6b7280] dark:text-[#94a3b8]">Loading passkeys...</p>
        ) : passkeys.length === 0 ? (
          <p className="mt-4 text-xs text-[#6b7280] dark:text-[#94a3b8]">
            No passkeys registered yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#f1f3f5] rounded-xl border border-[#e5e7eb] dark:divide-[#1e2733] dark:border-[#222c38]">
            {passkeys.map((pk) => (
              <li key={pk.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]">
                    {pk.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                    {pk.backedUp ? "Synced passkey" : pk.deviceType ?? "Device-bound"}
                    {pk.lastUsedAt ? ` · Last used ${new Date(pk.lastUsedAt).toISOString().slice(0, 10)}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={pkBusy}
                  onClick={() => void removePasskey(pk.id)}
                  className="min-h-[36px] cursor-pointer rounded-xl border border-[#e2e5ea] bg-white px-3 text-xs font-semibold text-[#be123c] hover:bg-[#fff1f2] disabled:opacity-50 dark:border-[#2a3441] dark:bg-[#161e27] dark:text-[#fda4af] dark:hover:bg-[#4c0519]/40"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
