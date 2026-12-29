"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "@branchink/ui";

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
  const [name, setName] = useState(initialName);
  const [handle, setHandle] = useState(initialHandle);
  const [email, setEmail] = useState(initialEmail);
  const [pendingEmail, setPendingEmail] = useState<string | null>(initialPendingEmail);
  const [bio, setBio] = useState(initialBio);
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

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

  async function handleAvatarUpload(file: File) {
    setBusy(true);
    setStatus({ kind: "ok", text: "Preparing upload..." });

    const sigRes = await fetch("/api/uploads/cloudinary", { method: "POST" });
    const sig = (await sigRes.json()) as {
      error?: string;
      uploadUrl?: string;
      apiKey?: string;
      timestamp?: number;
      folder?: string;
      allowedFormats?: string;
      signature?: string;
      maxBytes?: number;
    };

    if (!sigRes.ok || !sig.uploadUrl || !sig.signature) {
      setBusy(false);
      setStatus({ kind: "error", text: sig.error ?? "Upload unavailable." });
      return;
    }

    if (sig.maxBytes && file.size > sig.maxBytes) {
      setBusy(false);
      setStatus({ kind: "error", text: "Image must be 5 MB or smaller." });
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("api_key", sig.apiKey ?? "");
    formData.append("timestamp", String(sig.timestamp ?? ""));
    formData.append("folder", sig.folder ?? "branchink");
    formData.append("allowed_formats", sig.allowedFormats ?? "jpg,jpeg,png,webp,gif");
    formData.append("signature", sig.signature);

    const uploadRes = await fetch(sig.uploadUrl, { method: "POST", body: formData });
    const uploadData = (await uploadRes.json()) as { secure_url?: string; error?: { message?: string } };
    setBusy(false);

    if (!uploadRes.ok || !uploadData.secure_url) {
      setStatus({ kind: "error", text: uploadData.error?.message ?? "Image upload failed." });
      return;
    }

    setImageUrl(uploadData.secure_url);
    setStatus({ kind: "ok", text: "New avatar ready. Click Save profile to apply and remove the previous image." });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, handle, email, bio, imageKey: imageUrl }),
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
      setStatus({ kind: "error", text: data.error ?? "Could not update profile." });
      return;
    }

    const parts = ["Profile saved."];
    if (data.deletedPreviousImage) parts.push("Previous avatar removed.");
    if (data.emailChangeRequested) {
      setPendingEmail(email);
      parts.push(
        data.verificationSent
          ? `Verification link sent to ${email}. Confirm it to complete the email change.`
          : "Email change saved as pending, but the verification email could not be sent right now."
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
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-[#14181c] dark:text-[#f7f5f0]">Account &amp; Profile Settings</h2>
        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Display Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Handle</span>
              <input
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                required
                pattern="^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$"
                className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">
                Email {emailVerified ? "(Verified)" : "(Unverified)"}
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
              />
              {pendingEmail ? (
                <span className="block text-[11px] text-[#9a3412] dark:text-[#fbbf24]">
                  Pending verification for {pendingEmail}. Your current email stays active until confirmed.
                </span>
              ) : null}
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Profile Photo (JPG, PNG, WebP, GIF)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleAvatarUpload(file);
                }}
                className="w-full rounded-lg border border-[#d6d1c7] bg-[#f7f5f0] px-3 py-1.5 text-xs text-[#52524e] dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#9aa4ae]"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Short Bio</span>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={2}
              maxLength={320}
              className="w-full rounded-lg border border-[#d6d1c7] bg-white p-2.5 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-xs ${
                status?.kind === "error"
                  ? "text-[#881337] dark:text-[#fecdd3]"
                  : "text-[#73706a] dark:text-[#9aa4ae]"
              }`}
            >
              {status?.text ?? ""}
            </span>
            <Button type="submit" size="sm" disabled={busy}>
              {busy ? "Saving..." : "Save profile"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-[#14181c] dark:text-[#f7f5f0]">
          {passwordSet ? "Change Password" : "Set a Password"}
        </h3>
        <p className="mt-0.5 text-xs text-[#52524e] dark:text-[#9aa4ae]">
          {passwordSet
            ? "Update your sign-in password (minimum 8 characters)."
            : "Add a password so you can sign in with either GitHub or your email and password."}
        </p>
        <form onSubmit={handlePasswordSave} className="mt-4 space-y-3">
          {passwordSet ? (
            <label className="block space-y-1 text-xs sm:max-w-sm">
              <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Current Password</span>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
              />
            </label>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">New Password</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Confirm New Password</span>
              <input
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-xs ${
                passwordStatus?.kind === "error"
                  ? "text-[#881337] dark:text-[#fecdd3]"
                  : "text-[#134e4a] dark:text-[#99f6e4]"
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

      <Card className="border-[#f0c7d3] p-5 dark:border-[#7f1d1d]/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#881337] dark:text-[#fda4af]">Delete Account</h3>
            <p className="mt-0.5 text-xs text-[#52524e] dark:text-[#9aa4ae]">
              Permanently remove your profile, posts, revisions, patches, comments, reactions, and uploaded avatar.
            </p>
          </div>
          {!deleteOpen ? (
            <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
              Delete account
            </Button>
          ) : null}
        </div>

        {deleteOpen ? (
          <form onSubmit={handleDeleteAccount} className="mt-4 space-y-3 border-t border-[#f0c7d3] pt-4 dark:border-[#7f1d1d]/50">
            {deleteError ? (
              <div className="rounded-lg border border-[#f0c7d3] bg-[#fcebef] px-3 py-2 text-xs text-[#881337] dark:border-[#7f1d1d] dark:bg-[#2a1216] dark:text-[#fecdd3]">
                {deleteError}
              </div>
            ) : null}
            <div className={`grid grid-cols-1 gap-3 ${passwordSet ? "sm:grid-cols-2" : ""}`}>
              {passwordSet ? (
                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Current Password</span>
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#881337] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
                  />
                </label>
              ) : null}
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-[#52524e] dark:text-[#9aa4ae]">Type DELETE to confirm</span>
                <input
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="DELETE"
                  required
                  className="w-full rounded-lg border border-[#d6d1c7] bg-white px-3 py-2 text-sm text-[#14181c] focus:border-[#881337] focus:outline-none dark:border-[#2f3a47] dark:bg-[#101418] dark:text-[#e7e5e0]"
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
