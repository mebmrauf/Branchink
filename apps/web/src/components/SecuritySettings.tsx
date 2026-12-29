"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import type { PublicKeyCredentialCreationOptionsJSON } from "@simplewebauthn/browser";
import { Badge, Button, Card } from "@branchink/ui";
import { CheckCircleIcon } from "./Icons";

interface DeviceSession {
  id: string;
  deviceLabel: string;
  browser: string;
  os: string;
  ipHash: string;
  createdAt: string;
  lastSeenAt: string;
  isCurrent: boolean;
}

interface PasskeyItem {
  id: string;
  name: string;
  deviceType: string | null;
  backedUp: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

function relativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isMobileOs(os: string): boolean {
  return os === "iPhone" || os === "iPad" || os === "Android";
}

export function SecuritySettings() {
  const router = useRouter();

  // Signed-in devices state
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [sessionMsg, setSessionMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [sessionBusy, setSessionBusy] = useState(false);

  // Two-factor auth state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [recoveryRemaining, setRecoveryRemaining] = useState(0);
  const [setupData, setSetupData] = useState<{ secret: string; otpauthUri: string; qrSvg: string } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [disableOpen, setDisableOpen] = useState(false);
  const [disableCode, setDisableCode] = useState("");
  const [tfaMsg, setTfaMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [tfaBusy, setTfaBusy] = useState(false);

  // Passkeys state
  const [platformAvailable, setPlatformAvailable] = useState(false);
  const [passkeys, setPasskeys] = useState<PasskeyItem[]>([]);
  const [passkeyName, setPasskeyName] = useState("");
  const [addingPasskey, setAddingPasskey] = useState(false);
  const [pkMsg, setPkMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pkBusy, setPkBusy] = useState(false);

  const inputClass =
    "min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20";

  const loadAll = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const [sRes, tRes, pRes] = await Promise.all([
        fetch("/api/account/sessions", { cache: "no-store" }),
        fetch("/api/account/2fa", { cache: "no-store" }),
        fetch("/api/account/passkeys", { cache: "no-store" }),
      ]);
      if (sRes.ok) {
        const sData = (await sRes.json()) as { sessions: DeviceSession[] };
        setSessions(sData.sessions ?? []);
      }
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
      setLoadingSessions(false);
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

  async function revokeDevice(id: string) {
    setSessionBusy(true);
    setSessionMsg(null);
    const res = await fetch(`/api/account/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
    const data = (await res.json()) as { error?: string; loggedOutCurrent?: boolean };
    setSessionBusy(false);
    if (!res.ok) {
      setSessionMsg({ kind: "error", text: data.error ?? "Could not log out device." });
      return;
    }
    if (data.loggedOutCurrent) {
      router.push("/auth");
      router.refresh();
      return;
    }
    setSessions((prev) => prev.filter((s) => s.id !== id));
    setSessionMsg({ kind: "ok", text: "Device logged out." });
  }

  async function revokeOthers() {
    setSessionBusy(true);
    setSessionMsg(null);
    const res = await fetch("/api/account/sessions", { method: "POST" });
    const data = (await res.json()) as { error?: string; revokedCount?: number };
    setSessionBusy(false);
    if (!res.ok) {
      setSessionMsg({ kind: "error", text: data.error ?? "Could not log out other devices." });
      return;
    }
    setSessions((prev) => prev.filter((s) => s.isCurrent));
    setSessionMsg({
      kind: "ok",
      text:
        (data.revokedCount ?? 0) > 0
          ? `Logged out ${data.revokedCount} other ${data.revokedCount === 1 ? "device" : "devices"}.`
          : "No other active devices.",
    });
  }

  async function startTwoFactorSetup() {
    setTfaBusy(true);
    setTfaMsg(null);
    setRecoveryCodes(null);
    const res = await fetch("/api/account/2fa/setup", { method: "POST" });
    const data = (await res.json()) as { error?: string; secret?: string; otpauthUri?: string; qrSvg?: string };
    setTfaBusy(false);
    if (!res.ok || !data.secret || !data.qrSvg || !data.otpauthUri) {
      setTfaMsg({ kind: "error", text: data.error ?? "Could not start 2FA setup." });
      return;
    }
    setSetupData({ secret: data.secret, otpauthUri: data.otpauthUri, qrSvg: data.qrSvg });
    setVerifyCode("");
  }

  async function copySetupKey(secret: string) {
    try {
      await navigator.clipboard.writeText(secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 1800);
    } catch {
      // Ignore clipboard failures.
    }
  }

  function downloadRecoveryCodes(codes: string[]) {
    const content = [
      "BranchInk One-Time Recovery Codes",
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
    link.download = "branchink-recovery-codes.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function enableTwoFactor(e: React.FormEvent) {
    e.preventDefault();
    setTfaBusy(true);
    setTfaMsg(null);
    const res = await fetch("/api/account/2fa/enable", {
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
    setTfaMsg({ kind: "ok", text: "Two-factor authentication is now enabled. Save your recovery codes." });
  }

  async function disableTwoFactor(e: React.FormEvent) {
    e.preventDefault();
    setTfaBusy(true);
    setTfaMsg(null);
    const res = await fetch("/api/account/2fa/disable", {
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

  async function handleAddPasskey(attachment?: "platform" | "cross-platform") {
    setPkBusy(true);
    setPkMsg(null);
    try {
      const optRes = await fetch("/api/account/passkeys/register/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attachment ? { attachment } : {}),
      });
      const optData = (await optRes.json()) as PublicKeyCredentialCreationOptionsJSON & { error?: string };
      if (!optRes.ok) {
        throw new Error(optData.error ?? "Could not start passkey registration.");
      }

      const attestation = await startRegistration({ optionsJSON: optData });
      const label =
        passkeyName.trim() ||
        (attachment === "platform" ? "This device" : "Passkey");

      const verRes = await fetch("/api/account/passkeys/register/verify", {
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
    const res = await fetch(`/api/account/passkeys/${encodeURIComponent(id)}`, { method: "DELETE" });
    const data = (await res.json()) as { error?: string };
    setPkBusy(false);
    if (!res.ok) {
      setPkMsg({ kind: "error", text: data.error ?? "Could not remove passkey." });
      return;
    }
    setPasskeys((prev) => prev.filter((p) => p.id !== id));
    setPkMsg({ kind: "ok", text: "Passkey removed." });
  }

  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="space-y-5 w-full">
      {/* Signed-in Devices */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#111827] dark:text-[#f3f4f6]">
              Signed-in Devices
            </h3>
            <p className="mt-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              Review active sessions and log out remotely from any device you do not recognize.
            </p>
          </div>
          {otherSessionsCount > 0 ? (
            <Button variant="secondary" size="sm" disabled={sessionBusy} onClick={() => void revokeOthers()}>
              Log out other devices
            </Button>
          ) : null}
        </div>

        {sessionMsg ? (
          <p
            className={`mt-4 inline-flex items-center gap-1.5 text-xs font-medium ${
              sessionMsg.kind === "error"
                ? "text-[#be123c] dark:text-[#fda4af]"
                : "text-[#0f766e] dark:text-[#5eead4]"
            }`}
          >
            {sessionMsg.kind === "ok" ? <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" /> : null}
            {sessionMsg.text}
          </p>
        ) : null}

        {loadingSessions ? (
          <p className="mt-4 text-xs text-[#6b7280] dark:text-[#94a3b8]">Loading devices...</p>
        ) : sessions.length === 0 ? (
          <p className="mt-4 text-xs text-[#6b7280] dark:text-[#94a3b8]">
            Your current session will appear here after your next sign-in.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#f1f3f5] rounded-xl border border-[#e5e7eb] dark:divide-[#1e2733] dark:border-[#222c38]">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f3f4f6] text-[#4b5563] dark:bg-[#1a222d] dark:text-[#94a3b8]">
                    {isMobileOs(s.os) ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="7" y="2" width="10" height="20" rx="2" />
                        <path d="M11 18h2" />
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="12" rx="2" />
                        <path d="M2 20h20" />
                      </svg>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]">
                        {s.deviceLabel}
                      </span>
                      {s.isCurrent ? <Badge tone="pine">This device</Badge> : null}
                    </div>
                    <div className="mt-1 flex flex-col gap-0.5 text-[11px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
                      <span suppressHydrationWarning>
                        Last active: {relativeTime(s.lastSeenAt)} ({formatDateTime(s.lastSeenAt)})
                      </span>
                      <span suppressHydrationWarning>
                        First signed in: {formatDateTime(s.createdAt)} · net:{s.ipHash.slice(0, 8)}
                      </span>
                    </div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={sessionBusy}
                  onClick={() => void revokeDevice(s.id)}
                >
                  Log out
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Two-Factor Authentication */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-[#111827] dark:text-[#f3f4f6]">
                Two-Factor Authentication
              </h3>
              <Badge tone={twoFactorEnabled ? "pine" : "neutral"}>
                {twoFactorEnabled ? "Enabled" : "Off"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              Protect your account with a 6-digit code from Google Authenticator, 1Password, or Authy.
              {twoFactorEnabled ? ` ${recoveryRemaining} recovery codes left.` : ""}
            </p>
          </div>
          {!twoFactorEnabled && !setupData ? (
            <Button size="sm" disabled={tfaBusy} onClick={() => void startTwoFactorSetup()}>
              Enable 2FA
            </Button>
          ) : twoFactorEnabled && !disableOpen ? (
            <Button variant="secondary" size="sm" disabled={tfaBusy} onClick={() => setDisableOpen(true)}>
              Disable 2FA
            </Button>
          ) : null}
        </div>

        {tfaMsg ? (
          <p
            className={`mt-4 inline-flex items-center gap-1.5 text-xs font-medium ${
              tfaMsg.kind === "error"
                ? "text-[#be123c] dark:text-[#fda4af]"
                : "text-[#0f766e] dark:text-[#5eead4]"
            }`}
          >
            {tfaMsg.kind === "ok" ? <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" /> : null}
            {tfaMsg.text}
          </p>
        ) : null}

        {setupData ? (
          <form
            onSubmit={(e) => void enableTwoFactor(e)}
            className="mt-4 space-y-4 rounded-xl border border-[#e5e7eb] bg-[#f8f9f7] p-4 dark:border-[#222c38] dark:bg-[#0b0f14]"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div
                className="h-40 w-40 shrink-0 overflow-hidden rounded-xl border border-[#e5e7eb] bg-white p-2 [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: setupData.qrSvg }}
              />
              <div className="space-y-2.5 text-xs">
                <p className="font-semibold text-[#111827] dark:text-[#f3f4f6]">
                  1. Add to your authenticator app
                </p>
                <p className="text-[#6b7280] dark:text-[#94a3b8]">
                  On this device, tap below to open your authenticator app directly, or scan the QR code from another device.
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={setupData.otpauthUri}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#0f766e] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0d9488] dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf]"
                  >
                    Open in Authenticator app ↗
                  </a>
                  <Button type="button" variant="secondary" size="sm" onClick={() => void copySetupKey(setupData.secret)}>
                    {copiedSecret ? "Copied key" : "Copy setup key"}
                  </Button>
                </div>
                <code className="block break-all rounded-lg border border-[#e2e5ea] bg-white px-3 py-2 font-mono text-[11px] font-semibold tracking-wider text-[#111827] dark:border-[#2a3441] dark:bg-[#121820] dark:text-[#f3f4f6]">
                  {setupData.secret}
                </code>
              </div>
            </div>

            <label className="flex flex-col gap-2 text-xs sm:max-w-[14rem]">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">
                2. Enter 6-digit code
              </span>
              <input
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                required
                className={`${inputClass} font-mono tracking-widest`}
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={tfaBusy}>
                {tfaBusy ? "Verifying..." : "Verify & enable"}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setSetupData(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        {recoveryCodes ? (
          <div className="mt-4 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-4 dark:border-[#92400e] dark:bg-[#451a03]/40">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#92400e] dark:text-[#fcd34d]">
                  Save these one-time recovery codes in a safe place
                </p>
                <p className="mt-0.5 text-[11px] text-[#b45309] dark:text-[#fde68a]">
                  They will not be shown again. Each code works once if you lose your authenticator app.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => downloadRecoveryCodes(recoveryCodes)}
              >
                Download .txt
              </Button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {recoveryCodes.map((code) => (
                <code
                  key={code}
                  className="rounded-lg border border-[#fde68a] bg-white px-2.5 py-1.5 text-center font-mono text-xs font-semibold text-[#111827] dark:border-[#92400e] dark:bg-[#0b0f14] dark:text-[#f3f4f6]"
                >
                  {code}
                </code>
              ))}
            </div>
          </div>
        ) : null}

        {disableOpen ? (
          <form
            onSubmit={(e) => void disableTwoFactor(e)}
            className="mt-4 flex flex-col gap-3 rounded-xl border border-[#e5e7eb] bg-[#f8f9f7] p-4 sm:flex-row sm:items-end dark:border-[#222c38] dark:bg-[#0b0f14]"
          >
            <label className="flex flex-1 flex-col gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">
                Confirm with 6-digit or recovery code
              </span>
              <input
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value)}
                placeholder="123456 or XXXX-XXXX"
                required
                className={`${inputClass} font-mono`}
              />
            </label>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setDisableOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="sm" disabled={tfaBusy}>
                {tfaBusy ? "Disabling..." : "Turn off 2FA"}
              </Button>
            </div>
          </form>
        ) : null}
      </Card>

      {/* Passkeys */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#111827] dark:text-[#f3f4f6]">Passkeys</h3>
            <p className="mt-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              Sign in faster and more securely with Face ID, Touch ID, Windows Hello, or a security key.
            </p>
          </div>
          {!addingPasskey ? (
            <Button variant="secondary" size="sm" disabled={pkBusy} onClick={() => setAddingPasskey(true)}>
              Add passkey
            </Button>
          ) : null}
        </div>

        {pkMsg ? (
          <p
            className={`mt-4 inline-flex items-center gap-1.5 text-xs font-medium ${
              pkMsg.kind === "error"
                ? "text-[#be123c] dark:text-[#fda4af]"
                : "text-[#0f766e] dark:text-[#5eead4]"
            }`}
          >
            {pkMsg.kind === "ok" ? <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" /> : null}
            {pkMsg.text}
          </p>
        ) : null}

        {addingPasskey ? (
          <div className="mt-4 space-y-3 rounded-xl border border-[#e5e7eb] bg-[#f8f9f7] p-4 dark:border-[#222c38] dark:bg-[#0b0f14]">
            <label className="flex flex-col gap-2 text-xs sm:max-w-sm">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">
                Passkey label (optional)
              </span>
              <input
                value={passkeyName}
                onChange={(e) => setPasskeyName(e.target.value)}
                placeholder="e.g. MacBook Touch ID"
                maxLength={60}
                className={inputClass}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {platformAvailable ? (
                <Button type="button" size="sm" disabled={pkBusy} onClick={() => void handleAddPasskey("platform")}>
                  {pkBusy ? "Waiting for device..." : "Add to this device authenticator"}
                </Button>
              ) : null}
              <Button
                type="button"
                variant={platformAvailable ? "secondary" : "primary"}
                size="sm"
                disabled={pkBusy}
                onClick={() => void handleAddPasskey(platformAvailable ? "cross-platform" : undefined)}
              >
                {pkBusy
                  ? "Waiting..."
                  : platformAvailable
                  ? "Use security key or another device"
                  : "Create passkey"}
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setAddingPasskey(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

        {passkeys.length === 0 ? (
          <p className="mt-4 text-xs text-[#6b7280] dark:text-[#94a3b8]">
            No passkeys added yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#f1f3f5] rounded-xl border border-[#e5e7eb] dark:divide-[#1e2733] dark:border-[#222c38]">
            {passkeys.map((pk) => (
              <li
                key={pk.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#111827] dark:text-[#f3f4f6]">
                      {pk.name}
                    </span>
                    {pk.backedUp ? <Badge tone="pine">Synced</Badge> : null}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
                    Added {new Date(pk.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
                    {pk.lastUsedAt ? ` · Last used ${relativeTime(pk.lastUsedAt)}` : ""}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pkBusy}
                  onClick={() => void removePasskey(pk.id)}
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
