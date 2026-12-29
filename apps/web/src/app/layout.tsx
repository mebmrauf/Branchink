import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { getCurrentWebSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Branchink: Living, Forkable Posts",
  description: "Git-style evolution for human writing, without GitHub's friction.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getCurrentWebSession();

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">
        <Navbar userEmail={session?.email ?? null} userHandle={session?.handle ?? null} />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-stone-200/80 bg-white/60 py-8 mt-16">
          <div className="mx-auto max-w-5xl px-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
            <p>Branchink · Living, forkable posts built on Next.js, Neon Postgres &amp; Cloudflare Workers.</p>
            <div className="flex flex-wrap items-center gap-4">
              <a href="/search" className="hover:text-[#14181c]">Search</a>
              <a href="/write" className="hover:text-[#14181c]">Write</a>
              <a href="/feed.xml" className="hover:text-[#14181c]">RSS</a>
              <a href="/llms.txt" className="hover:text-[#14181c]">llms.txt</a>
              <a href="https://github.com/mebmrauf/Branchink" target="_blank" rel="noreferrer" className="hover:text-[#14181c]">GitHub</a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
