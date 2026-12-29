import type { Metadata, Viewport } from "next";
import { DM_Sans, Inter, JetBrains_Mono } from "next/font/google";
import { getPublicAppUrl } from "@branchink/core";
import "./globals.css";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { Navbar } from "@/components/Navbar";
import { PwaRegister } from "@/components/PwaRegister";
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

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f766e" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f14" },
  ],
};

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: {
    default: "BranchInk: Publish once. Keep it true.",
    template: "%s | BranchInk",
  },
  description:
    "Write living posts with versioned Editions, readable diffs, paragraph suggestions, and clean forks.",
  appleWebApp: {
    capable: true,
    title: "BranchInk",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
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
    title: "BranchInk: Publish once. Keep it true.",
    description:
      "Write living posts with versioned Editions, readable diffs, paragraph suggestions, and clean forks.",
    ...(siteUrl ? { url: siteUrl } : {}),
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "BranchInk: Publish once. Keep it true.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "BranchInk: Publish once. Keep it true.",
    description:
      "Write living posts with versioned Editions, readable diffs, paragraph suggestions, and clean forks.",
    images: ["/og-image.png"],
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
              "try{var t=localStorage.getItem('bk-theme');var s=window.matchMedia('(prefers-color-scheme: dark)').matches;if(t==='dark'||((!t||t==='system')&&s)){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}",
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
        <PwaRegister />
        <footer className="mt-14 border-t border-[#e5e7eb] pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] md:mt-16 md:py-6 dark:border-[#222c38]">
          <div className="bk-container flex flex-row flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs text-[#6b7280] dark:text-[#94a3b8]">
            <p className="whitespace-nowrap">
              © {new Date().getUTCFullYear()} BranchInk · Built by{" "}
              <a
                href="https://bmrauf.me"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#111827] transition-colors hover:text-[#0f766e] dark:text-[#f3f4f6] dark:hover:text-[#2dd4bf]"
              >
                B M Rauf
              </a>
            </p>
            <a
              href="/feed.xml"
              className="shrink-0 font-semibold transition-colors hover:text-[#0f766e] dark:hover:text-[#2dd4bf]"
            >
              RSS
            </a>
          </div>
        </footer>
        <MobileBottomNav
          userEmail={session?.email ?? null}
          userHandle={session?.handle ?? null}
          userImageUrl={session?.imageUrl ?? null}
          unreadCount={unreadCount}
        />
      </body>
    </html>
  );
}
