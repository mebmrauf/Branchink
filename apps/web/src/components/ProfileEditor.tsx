"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card } from "@branchink/ui";

export function ProfileEditor({
  initialName,
  initialBio,
  initialImageUrl,
}: {
  initialName: string;
  initialBio: string;
  initialImageUrl: string | null;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [bio, setBio] = useState(initialBio);
  const [imageUrl, setImageUrl] = useState<string | null>(initialImageUrl);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleAvatarUpload(file: File) {
    setBusy(true);
    setStatus("Requesting Cloudinary upload signature...");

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
      setStatus(sig.error ?? "Upload unavailable.");
      return;
    }

    if (sig.maxBytes && file.size > sig.maxBytes) {
      setBusy(false);
      setStatus("Image must be 5 MB or smaller.");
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
      setStatus(uploadData.error?.message ?? "Cloudinary upload failed.");
      return;
    }

    setImageUrl(uploadData.secure_url);
    setStatus("New avatar ready. Click Save profile to apply and remove the previous image.");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, bio, imageKey: imageUrl }),
    });
    const data = (await res.json()) as { error?: string; deletedPreviousImage?: boolean };
    setBusy(false);
    if (!res.ok) {
      setStatus(data.error ?? "Could not update profile.");
      return;
    }
    setStatus(
      data.deletedPreviousImage
        ? "Profile saved and previous image deleted from Cloudinary."
        : "Profile saved."
    );
    router.refresh();
  }

  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-[#14181c]">Edit Your Profile</h2>
      <form onSubmit={handleSave} className="mt-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[#52524e]">Display Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full rounded-lg border border-[#d6d1c7] px-3 py-2 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-[#52524e]">Avatar (Cloudinary branchink folder)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleAvatarUpload(file);
              }}
              className="w-full rounded-lg border border-[#d6d1c7] bg-[#f7f5f0] px-3 py-1.5 text-xs text-[#52524e]"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-[#52524e]">Short Bio</span>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={2}
            maxLength={320}
            className="w-full rounded-lg border border-[#d6d1c7] p-2.5 text-sm text-[#14181c] focus:border-[#134e4a] focus:outline-none"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#73706a]">{status ?? ""}</span>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? "Saving..." : "Save profile"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
