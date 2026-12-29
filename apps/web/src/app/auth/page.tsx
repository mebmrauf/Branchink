import { AuthForm } from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const githubEnabled = Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() && process.env.GITHUB_CLIENT_SECRET?.trim()
  );

  return (
    <AuthForm
      githubEnabled={githubEnabled}
      initialError={error ?? null}
    />
  );
}
