import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured, users } from "@branchink/db";
import { ArrowLeftIcon } from "@/components/Icons";
import { ProfileEditor } from "@/components/ProfileEditor";
import { SecuritySettings } from "@/components/SecuritySettings";
import { SettingsShell } from "@/components/SettingsShell";
import { getCurrentWebSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings",
  robots: { index: false, follow: false },
};

export default async function SettingsPage() {
  const session = await getCurrentWebSession();
  if (!session) redirect("/auth");
  if (!isDatabaseConfigured()) redirect("/");

  const db = getDb();
  const [account] = await db
    .select({
      name: users.name,
      handle: users.handle,
      email: users.email,
      pendingEmail: users.pendingEmail,
      emailVerified: users.emailVerified,
      passwordHash: users.passwordHash,
      bio: users.bio,
      imageKey: users.imageKey,
    })
    .from(users)
    .where(eq(users.id, session.sub))
    .limit(1);

  if (!account) redirect("/auth");

  return (
    <div className="bk-container py-[clamp(1.75rem,3vw,2.75rem)] space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href={`/u/${account.handle}`}
            className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-semibold text-[#4b5563] transition-colors hover:text-[#0f766e] dark:text-[#94a3b8] dark:hover:text-[#2dd4bf]"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            Back to @{account.handle}
          </Link>
          <h1 className="bk-serif mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#111827] dark:text-[#f3f4f6]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[#4b5563] dark:text-[#94a3b8]">
            Manage your profile, signed-in devices, two-factor authentication, passkeys, and push alerts.
          </p>
        </div>
      </div>

      <SettingsShell
        profileContent={
          <ProfileEditor
            initialName={account.name}
            initialHandle={account.handle}
            initialEmail={account.email}
            initialPendingEmail={account.pendingEmail}
            emailVerified={account.emailVerified}
            hasPassword={Boolean(account.passwordHash)}
            initialBio={account.bio}
            initialImageUrl={account.imageKey}
          />
        }
        securityContent={<SecuritySettings />}
      />
    </div>
  );
}
