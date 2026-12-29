"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card } from "@branchink/ui";
import { CheckCircleIcon } from "./Icons";
import {
  ACCEPTED_IMAGE_INPUT,
  AVATAR_IMAGE_OPTIMIZE,
  describeOptimization,
  optimizeImageForUpload,
  uploadImageToCloudinary,
} from "@/lib/image-optimize";

export function ProfileEditor({
  initialName,
  initialHandle,
  initialEmail,
  initialPendingEmail,
  emailVerified,
  hasPassword = true,
  initialBio,
  initialImageUrl,
}: {
  initialName: string;
  initialHandle: string;
  initialEmail: string;
  initialPendingEmail: string | null;
  emailVerified: boolean;
  hasPassword?: boolean;
  initialBio: string;
  initialImageUrl: string | null;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialName);
  const [handle, setHandle] = useState(initialHandle);
  const [handleCheck, setHandleCheck] = useState<
    | { state: "idle" }
    | { state: "checking" }
    | { state: "available"; text: string }
    | { state: "unavailable"; text: string }
  >({ state: "idle" });
  const [email, setEmail] = useState(initialEmail);
  const [pendingEmail, setPendingEmail] = useState<string | null>(initialPendingEmail);
  const [bio, setBio] = useState(initialBio);
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl);
  const [pendingAvatar, setPendingAvatar] = useState<{
    file: File;
    previewUrl: string;
    summary: string;
  } | null>(null);
  const pendingPreviewRef = useRef<string | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const trimmed = handle.trim().toLowerCase();
    if (!trimmed || trimmed === initialHandle.trim().toLowerCase()) {
      setHandleCheck({ state: "idle" });
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      setHandleCheck({ state: "checking" });
      fetch(`/api/auth/check-handle?handle=${encodeURIComponent(trimmed)}`, {
        cache: "no-store",
      })
        .then((r) => r.json())
        .then((data: { available?: boolean; reason?: string }) => {
          if (cancelled) return;
          if (data.available) {
            setHandleCheck({ state: "available", text: `@${trimmed} is available` });
          } else {
            setHandleCheck({
              state: "unavailable",
              text: data.reason ?? `@${trimmed} is already taken.`,
            });
          }
        })
        .catch(() => {
          if (!cancelled) setHandleCheck({ state: "idle" });
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [handle, initialHandle]);

  useEffect(() => {
    return () => {
      if (pendingPreviewRef.current) {
        URL.revokeObjectURL(pendingPreviewRef.current);
        pendingPreviewRef.current = null;
      }
    };
  }, []);

  function clearPendingAvatar() {
    if (pendingPreviewRef.current) {
      URL.revokeObjectURL(pendingPreviewRef.current);
      pendingPreviewRef.current = null;
    }
    setPendingAvatar(null);
  }

  const displayedImageUrl = pendingAvatar?.previewUrl ?? imageUrl;

  const [passwordSet, setPasswordSet] = useState(hasPassword);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordStatus, setPasswordStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const inputClass =
    "min-h-[42px] w-full rounded-xl border border-[#e2e5ea] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6b7280] transition-colors focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 dark:border-[#2a3441] dark:bg-[#0b0f14] dark:text-[#f3f4f6] dark:placeholder:text-[#64748b] dark:focus:border-[#2dd4bf] dark:focus:ring-[#2dd4bf]/20";

  async function handleAvatarUpload(file: File) {
    setBusy(true);
    setStatus({ kind: "ok", text: "Optimizing photo..." });

    let optimized;
    try {
      optimized = await optimizeImageForUpload(file, AVATAR_IMAGE_OPTIMIZE);
    } catch (err) {
      setBusy(false);
      setStatus({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not process photo.",
      });
      return;
    }

    if (pendingPreviewRef.current) {
      URL.revokeObjectURL(pendingPreviewRef.current);
    }
    const previewUrl = URL.createObjectURL(optimized.file);
    pendingPreviewRef.current = previewUrl;
    const summary = describeOptimization(optimized);
    setPendingAvatar({ file: optimized.file, previewUrl, summary });
    setBusy(false);
    setStatus({
      kind: "ok",
      text: `Photo ready (${summary}). It will upload when you click Save changes.`,
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);

    let nextImageUrl = imageUrl;
    if (pendingAvatar) {
      setStatus({ kind: "ok", text: "Uploading photo..." });
      try {
        nextImageUrl = await uploadImageToCloudinary(pendingAvatar.file);
      } catch (err) {
        setBusy(false);
        setStatus({
          kind: "error",
          text: err instanceof Error ? err.message : "Image upload failed.",
        });
        return;
      }
    }

    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, handle, email, bio, imageKey: nextImageUrl }),
    });
    const data = (await res.json()) as {
      error?: string;
      handle?: string;
      emailChangeRequested?: boolean;
      verificationSent?: boolean;
      deletedPreviousImage?: boolean;
    };
    setBusy(false);
    if (!res.ok) {
      if (pendingAvatar && nextImageUrl && nextImageUrl !== imageUrl) {
        // Upload already succeeded; keep the uploaded URL so retrying save does not re-upload.
        setImageUrl(nextImageUrl);
        clearPendingAvatar();
      }
      setStatus({ kind: "error", text: data.error ?? "Could not update profile." });
      return;
    }

    setImageUrl(nextImageUrl);
    clearPendingAvatar();

    const parts = ["Profile updated."];
    if (data.emailChangeRequested) {
      setPendingEmail(email);
      parts.push(
        data.verificationSent
          ? `Check ${email} to confirm your new email address.`
          : "Email change saved as pending, but the verification link could not be sent right now."
      );
    }
    setStatus({ kind: "ok", text: parts.join(" ") });

    if (data.handle && data.handle !== initialHandle) {
      router.push(`/u/${data.handle}`);
    }
    router.refresh();
  }

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      setPasswordStatus({ kind: "error", text: "New passwords do not match." });
      return;
    }
    setSavingPassword(true);
    setPasswordStatus(null);
    const res = await fetch("/api/profile/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: passwordSet ? currentPassword : undefined,
        newPassword,
      }),
    });
    const data = (await res.json()) as { error?: string; message?: string; hasPassword?: boolean };
    setSavingPassword(false);
    if (!res.ok) {
      setPasswordStatus({ kind: "error", text: data.error ?? "Could not update password." });
      return;
    }
    setPasswordSet(true);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordStatus({ kind: "ok", text: data.message ?? "Password saved." });
    router.refresh();
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleting(true);
    setDeleteError(null);
    const res = await fetch("/api/profile", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        password: passwordSet ? deletePassword : undefined,
        confirmation: deleteConfirm,
      }),
    });
    const data = (await res.json()) as { error?: string };
    setDeleting(false);
    if (!res.ok) {
      setDeleteError(data.error ?? "Could not delete account.");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="space-y-5 w-full">
      {/* Public Profile Details */}
      <Card className="p-5 sm:p-6">
        <div>
          <h2 className="text-base font-bold text-[#111827] dark:text-[#f3f4f6]">
            Profile Details
          </h2>
          <p className="mt-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
            This information appears on your public profile and next to your posts.
          </p>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          {/* Avatar preview + clean upload button */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#e5e7eb] bg-[#f8f9f7] p-4 dark:border-[#222c38] dark:bg-[#0b0f14]">
            {displayedImageUrl ? (
              <img
                src={displayedImageUrl}
                alt={name || "Profile photo"}
                referrerPolicy="no-referrer"
                className="h-16 w-16 shrink-0 rounded-full border border-[#e5e7eb] object-cover dark:border-[#2a3441]"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-[#99f6e4] bg-[#f0fdfa] text-xl font-bold text-[#0f766e] dark:border-[#115e59] dark:bg-[#042f2e] dark:text-[#5eead4]">
                {(name || handle || "U").slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_IMAGE_INPUT}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleAvatarUpload(file);
                    e.target.value = "";
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Change photo
                </Button>
                {displayedImageUrl ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => {
                      clearPendingAvatar();
                      setImageUrl(null);
                    }}
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
              <p className="text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                JPG, PNG, WebP, GIF, or HEIC/HEIF. Optimized to WebP locally and uploaded when you click Save changes.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Display name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Username</span>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#6b7280] dark:text-[#94a3b8]">
                  @
                </span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase())}
                  required
                  pattern="^[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?$"
                  className={`${inputClass} pl-8`}
                />
              </div>
              {handleCheck.state === "checking" ? (
                <span className="text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                  Checking availability...
                </span>
              ) : handleCheck.state === "available" ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0f766e] dark:text-[#5eead4]">
                  <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" />
                  {handleCheck.text}
                </span>
              ) : handleCheck.state === "unavailable" ? (
                <span className="text-[11px] font-medium text-[#be123c] dark:text-[#fda4af]">
                  {handleCheck.text}
                </span>
              ) : null}
            </label>
          </div>

          <label className="flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Email address</span>
              <Badge tone={emailVerified ? "pine" : "ochre"}>
                {emailVerified ? "Verified" : "Unverified"}
              </Badge>
            </div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputClass}
            />
            {pendingEmail ? (
              <span className="block text-[11px] text-[#b45309] dark:text-[#fcd34d]">
                Waiting for confirmation on {pendingEmail}. Your current email stays active until verified.
              </span>
            ) : (
              <span className="block text-[11px] text-[#6b7280] dark:text-[#94a3b8]">
                Changing your email sends a confirmation link to the new address.
              </span>
            )}
          </label>

          <label className="flex flex-col gap-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Short bio</span>
              <span className="font-mono text-[11px] text-[#6b7280] tabular-nums dark:text-[#94a3b8]">
                {bio.length}/320
              </span>
            </div>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              maxLength={320}
              placeholder="Tell readers what you write about..."
              className={`${inputClass} min-h-[5.5rem] resize-y`}
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f3f5] pt-4 dark:border-[#1e2733]">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                status?.kind === "error"
                  ? "text-[#be123c] dark:text-[#fda4af]"
                  : "text-[#0f766e] dark:text-[#5eead4]"
              }`}
            >
              {status?.kind === "ok" ? <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" /> : null}
              {status?.text ?? ""}
            </span>
            <Button
              type="submit"
              size="sm"
              disabled={busy || handleCheck.state === "unavailable" || handleCheck.state === "checking"}
            >
              {busy ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Password Settings */}
      <Card className="p-5 sm:p-6">
        <h3 className="text-base font-bold text-[#111827] dark:text-[#f3f4f6]">
          {passwordSet ? "Password" : "Set a Password"}
        </h3>
        <p className="mt-0.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
          {passwordSet
            ? "Update your sign-in password (at least 8 characters)."
            : "Add a password so you can sign in with either GitHub or your email and password."}
        </p>
        <form onSubmit={handlePasswordSave} className="mt-4 space-y-4">
          {passwordSet ? (
            <label className="flex flex-col gap-2 text-xs sm:max-w-sm">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Current password</span>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                autoComplete="current-password"
                className={inputClass}
              />
            </label>
          ) : null}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">New password</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-2 text-xs">
              <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Confirm new password</span>
              <input
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className={inputClass}
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f3f5] pt-4 dark:border-[#1e2733]">
            <span
              className={`text-xs font-medium ${
                passwordStatus?.kind === "error"
                  ? "text-[#be123c] dark:text-[#fda4af]"
                  : "text-[#0f766e] dark:text-[#5eead4]"
              }`}
            >
              {passwordStatus?.text ?? ""}
            </span>
            <Button type="submit" size="sm" variant="secondary" disabled={savingPassword}>
              {savingPassword ? "Saving..." : passwordSet ? "Update password" : "Set password"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Danger Zone */}
      <Card className="border-[#fecdd3] p-5 sm:p-6 dark:border-[#7f1d1d]/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#be123c] dark:text-[#fda4af]">Delete Account</h3>
            <p className="mt-0.5 text-xs text-[#4b5563] dark:text-[#94a3b8]">
              Permanently deletes your profile, posts, suggestions, comments, likes, and uploaded photo.
            </p>
          </div>
          {!deleteOpen ? (
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              Delete account
            </Button>
          ) : null}
        </div>

        {deleteOpen ? (
          <form
            onSubmit={handleDeleteAccount}
            className="mt-4 space-y-4 border-t border-[#fecdd3] pt-4 dark:border-[#7f1d1d]/50"
          >
            {deleteError ? (
              <div className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3.5 py-2.5 text-xs text-[#be123c] dark:border-[#7f1d1d] dark:bg-[#4c0519]/40 dark:text-[#fda4af]">
                {deleteError}
              </div>
            ) : null}
            <div className={`grid grid-cols-1 gap-4 ${passwordSet ? "sm:grid-cols-2" : ""}`}>
              {passwordSet ? (
                <label className="flex flex-col gap-2 text-xs">
                  <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Current password</span>
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className={inputClass}
                  />
                </label>
              ) : null}
              <label className="flex flex-col gap-2 text-xs">
                <span className="font-semibold text-[#374151] dark:text-[#cbd5e1]">Type DELETE to confirm</span>
                <input
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="DELETE"
                  required
                  className={inputClass}
                />
              </label>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setDeleteOpen(false)} disabled={deleting}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="sm"
                disabled={deleting || deleteConfirm !== "DELETE"}
              >
                {deleting ? "Deleting..." : "Permanently delete account"}
              </Button>
            </div>
          </form>
        ) : null}
      </Card>
    </div>
  );
}
