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
        <h1 className="bk-serif text-2xl font-bold tracking-tight text-[#111827] dark:text-[#f3f4f6]">
          {ok ? "Email Verified" : "Verification Issue"}
        </h1>
        <p className="mt-2 text-sm text-[#4b5563] dark:text-[#94a3b8]">{statusText}</p>
        <div className="mt-6">
          <Link href="/">
            <Button variant="primary">Go to BranchInk</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
