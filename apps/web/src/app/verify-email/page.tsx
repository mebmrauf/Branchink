import Link from "next/link";
import { getPublicAppUrl } from "@branchink/core";
import { Card, Button } from "@branchink/ui";

export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  let statusText = "Missing verification token.";
  let ok = false;

  if (token) {
    const baseUrl = getPublicAppUrl();
    try {
      const res = await fetch(`${baseUrl}/api/auth/verify?token=${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as { message?: string; error?: string };
      ok = res.ok;
      statusText = res.ok
        ? data.message ?? "Email verified!"
        : data.error ?? "Verification failed.";
    } catch {
      statusText = "Could not verify token right now.";
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <Card className="p-8 text-center">
        <h1 className="text-xl font-bold text-stone-900 dark:text-[#f7f5f0]">
          {ok ? "Email Verified" : "Verification Issue"}
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-[#c5ccd4]">{statusText}</p>
        <div className="mt-6">
          <Link href="/">
            <Button variant="primary">Go to BranchInk</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
