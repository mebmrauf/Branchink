import { AuthForm } from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; twoFactor?: string }>;
}) {
  const { error, twoFactor } = await searchParams;
  const githubEnabled = Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim()
  );

  return (
    <AuthForm
      githubEnabled={githubEnabled}
      initialError={error ?? null}
      initialTwoFactor={twoFactor === "1"}
    />
  );
}
