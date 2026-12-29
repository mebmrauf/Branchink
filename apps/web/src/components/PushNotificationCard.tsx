"use client";

import { useEffect, useState } from "react";
import { Badge, Button, Card } from "@branchink/ui";
import { BellIcon, CheckCircleIcon } from "./Icons";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function PushNotificationCard({ compact = false }: { compact?: boolean }) {
  const [supported, setSupported] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    const canPush =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setSupported(canPush);
    if (canPush) setPermission(Notification.permission);

    void (async () => {
      try {
        const res = await fetch("/api/account/push", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            configured: boolean;
            vapidPublicKey: string | null;
            subscriptionCount: number;
          };
          setConfigured(data.configured);
          setVapidPublicKey(data.vapidPublicKey);
          setDeviceCount(data.subscriptionCount ?? 0);
        }
        if (canPush) {
          const reg = await navigator.serviceWorker.ready;
          const existing = await reg.pushManager.getSubscription();
          setSubscribed(Boolean(existing));
        }
      } catch {
        // Ignore transient offline errors.
      }
    })();
  }, []);

  async function enablePush() {
    if (!supported || !configured || !vapidPublicKey) return;
    setBusy(true);
    setStatus(null);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        setStatus({
          kind: "error",
          text: "Notifications are blocked in your browser settings.",
        });
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error("Browser returned an incomplete push subscription.");
      }

      const res = await fetch("/api/account/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? "Could not save notification preference.");
      }
      setSubscribed(true);
      setDeviceCount((n) => n + 1);
      setStatus({ kind: "ok", text: "Push notifications enabled on this device." });
    } catch (err) {
      setStatus({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not enable push notifications.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function disablePush() {
    if (!supported) return;
    setBusy(true);
    setStatus(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await fetch("/api/account/push", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        });
        await existing.unsubscribe();
      }
      setSubscribed(false);
      setDeviceCount((n) => Math.max(0, n - 1));
      setStatus({ kind: "ok", text: "Push notifications turned off on this device." });
    } catch (err) {
      setStatus({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not disable push notifications.",
      });
    } finally {
      setBusy(false);
    }
  }

  const badgeLabel = subscribed
    ? "Enabled"
    : !supported
    ? "Unavailable"
    : permission === "denied"
    ? "Blocked"
    : !configured
    ? "Not ready"
    : "Off";

  return (
    <Card className={compact ? "p-4" : "p-5 sm:p-6"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f0fdfa] text-[#0f766e] dark:bg-[#042f2e] dark:text-[#5eead4]">
            <BellIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className={compact ? "text-sm font-bold text-[#111827] dark:text-[#f3f4f6]" : "text-base font-bold text-[#111827] dark:text-[#f3f4f6]"}>
                Browser Push Notifications
              </h3>
              <Badge tone={subscribed ? "pine" : permission === "denied" ? "rose" : "neutral"}>
                {badgeLabel}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
              {!supported
                ? "Your current browser does not support Web Push notifications."
                : permission === "denied"
                ? "Allow notifications for BranchInk in your browser site settings to receive live alerts."
                : !configured
                ? "Push delivery is not enabled on this server yet."
                : subscribed
                ? `Receiving real-time alerts for comments, patches, forks, and followers (${deviceCount} ${deviceCount === 1 ? "device" : "devices"}).`
                : "Get instant alerts on your phone or desktop for new comments, patches, forks, and followers."}
            </p>
          </div>
        </div>

        {supported && configured && permission !== "denied" ? (
          subscribed ? (
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void disablePush()}>
              {busy ? "Turning off..." : "Disable push"}
            </Button>
          ) : (
            <Button size="sm" disabled={busy} onClick={() => void enablePush()}>
              {busy ? "Enabling..." : "Enable push"}
            </Button>
          )
        ) : null}
      </div>

      {status ? (
        <p
          className={`mt-3 inline-flex items-center gap-1.5 text-xs font-medium ${
            status.kind === "error"
              ? "text-[#be123c] dark:text-[#fda4af]"
              : "text-[#0f766e] dark:text-[#5eead4]"
          }`}
        >
          {status.kind === "ok" ? <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" /> : null}
          {status.text}
        </p>
      ) : null}
    </Card>
  );
}
