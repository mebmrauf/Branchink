import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NotificationsClient } from "@/components/NotificationsClient";
import { PushNotificationCard } from "@/components/PushNotificationCard";
import { listNotificationsForUser } from "@/lib/notifications";
import { getCurrentWebSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Notifications",
  robots: { index: false, follow: false },
};

export default async function NotificationsPage() {
  const session = await getCurrentWebSession();
  if (!session) redirect("/auth");

  const items = await listNotificationsForUser(session.sub);

  return (
    <div className="bk-container py-[clamp(1.75rem,3vw,2.75rem)] space-y-6">
      <div>
        <h1 className="bk-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#111827] dark:text-[#f3f4f6]">
          Notifications
        </h1>
        <p className="mt-1 text-sm text-[#4b5563] dark:text-[#94a3b8]">
          Patches, reviews, comments, forks, and new followers.
        </p>
      </div>
      <PushNotificationCard compact />
      <NotificationsClient initialItems={items} />
    </div>
  );
}
