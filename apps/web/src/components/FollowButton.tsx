"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@branchink/ui";

export function FollowButton({
  handle,
  initialFollowing,
  isSignedIn,
}: {
  handle: string;
  initialFollowing: boolean;
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!isSignedIn) {
      router.push("/auth");
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/users/${encodeURIComponent(handle)}/follow`, { method: "POST" });
    setBusy(false);
    if (res.ok) {
      const data = (await res.json()) as { following: boolean };
      setFollowing(data.following);
      router.refresh();
    }
  }

  return (
    <Button
      variant={following ? "secondary" : "primary"}
      size="sm"
      disabled={busy}
      onClick={toggle}
    >
      {busy ? "..." : following ? "Following" : "Follow"}
    </Button>
  );
}
