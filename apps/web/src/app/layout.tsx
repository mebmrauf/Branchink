import type { Metadata } from "next";
import { getPublicAppUrl } from "@branchink/core";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { UnverifiedBanner } from "@/components/UnverifiedBanner";
import { getUnreadNotificationCount } from "@/lib/notifications";
import { getCurrentWebSession } from "@/lib/session";

const siteUrl = getPublicAppUrl();

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: {
    default: "BranchInk: Living, Forkable Posts",
    template: "%s | BranchInk",
  },
  description:
    "Write living posts with versioned Editions, readable diffs, paragraph patches, and clean forks.",
  keywords: [
    "BranchInk",
    "living posts",
    "forkable blog",
    "versioned writing",
    "technical blogging",
    "developer essays",
  ],
  applicationName: "BranchInk",
  alternates: siteUrl ? { canonical: "/" } : undefined,
  openGraph: {
    type: "website",
    siteName: "BranchInk",
    title: "BranchInk: Living, Forkable Posts",
    description:
      "Write living posts with versioned Editions, readable diffs, paragraph patches, and clean forks.",
    ...(siteUrl ? { url: siteUrl } : {}),
  },
  twitter: {
    card: "summary_large_image",
    title: "BranchInk: Living, Forkable Posts",
    description:
      "Write living posts with versioned Editions, readable diffs, paragraph patches, and clean forks.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getCurrentWebSession();
  const unreadCount = session ? await getUnreadNotificationCount(session.sub) : 0;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('bk-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <Navbar
          userEmail={session?.email ?? null}
          userHandle={session?.handle ?? null}
          unreadCount={unreadCount}
        />
        {session && session.emailVerified === false ? (
          <UnverifiedBanner email={session.email} />
        ) : null}
        <main className="flex-1">{children}</main>
        <footer className="border-t border-stone-200/80 bg-white/60 py-8 mt-16 dark:border-[#252e38] dark:bg-[#101418]">
          <div className="bk-container flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500 dark:text-[#9aa4ae]">
            <p>© {new Date().getUTCFullYear()} BranchInk. Living, forkable posts.</p>
            <div className="flex flex-wrap items-center gap-4">
              <a href="/search" className="hover:text-[#14181c] dark:hover:text-[#f7f5f0]">Search</a>
              <a href="/write" className="hover:text-[#14181c] dark:hover:text-[#f7f5f0]">Write</a>
              <a href="/feed.xml" className="hover:text-[#14181c] dark:hover:text-[#f7f5f0]">RSS</a>
              <a href="/llms.txt" className="hover:text-[#14181c] dark:hover:text-[#f7f5f0]">llms.txt</a>
              <a href="https://github.com/mebmrauf/Branchink" target="_blank" rel="noreferrer" className="hover:text-[#14181c] dark:hover:text-[#f7f5f0]">GitHub</a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
