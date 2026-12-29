import type { Metadata } from "next";
import { DM_Sans, Inter, JetBrains_Mono } from "next/font/google";
import { getPublicAppUrl } from "@branchink/core";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { UnverifiedBanner } from "@/components/UnverifiedBanner";
import { getUnreadNotificationCount } from "@/lib/notifications";
import { getCurrentWebSession } from "@/lib/session";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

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
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${dmSans.variable} ${jetbrains.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('bk-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[#0f766e] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Skip to main content
        </a>
        <Navbar
          userEmail={session?.email ?? null}
          userHandle={session?.handle ?? null}
          userImageUrl={session?.imageUrl ?? null}
          unreadCount={unreadCount}
        />
        {session && session.emailVerified === false ? (
          <UnverifiedBanner email={session.email} />
        ) : null}
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <footer className="mt-16 border-t border-[#e5e7eb] bg-white/80 py-10 dark:border-[#222c38] dark:bg-[#0d1218]">
          <div className="bk-container flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold tracking-tight text-[#111827] dark:text-[#f3f4f6]">
                BranchInk
              </p>
              <p className="mt-1 text-xs text-[#6b7280] dark:text-[#94a3b8]">
                Living, forkable posts that stay accurate as knowledge grows. © {new Date().getUTCFullYear()}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#4b5563] dark:text-[#94a3b8]">
              <a href="/" className="hover:text-[#0f766e] dark:hover:text-[#2dd4bf]">Explore</a>
              <a href="/search" className="hover:text-[#0f766e] dark:hover:text-[#2dd4bf]">Topics</a>
              <a href="/write" className="hover:text-[#0f766e] dark:hover:text-[#2dd4bf]">Write</a>
              <a href="/feed.xml" className="hover:text-[#0f766e] dark:hover:text-[#2dd4bf]">RSS</a>
              <a href="/llms.txt" className="hover:text-[#0f766e] dark:hover:text-[#2dd4bf]">llms.txt</a>
              <a
                href="https://github.com/mebmrauf/Branchink"
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#0f766e] dark:hover:text-[#2dd4bf]"
              >
                GitHub
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
