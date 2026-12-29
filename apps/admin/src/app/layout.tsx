import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Branchink Admin — Isolated Console",
  description: "Moderation, audit logs, and security console for Branchink.",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
