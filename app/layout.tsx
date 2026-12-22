import type { Metadata, Viewport } from "next";
import { Fraunces, Quicksand } from "next/font/google";
import "./globals.css";
import { siteUrl as siteUrlFromEnv } from "@/lib/links";

// Self-hosted at build time by next/font: no requests to Google from visitors' browsers.
const body = Quicksand({
  subsets: ["latin"],
  variable: "--font-body-loaded",
  display: "swap",
});

const heading = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-heading-loaded",
  display: "swap",
});

const siteUrl = siteUrlFromEnv();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Conscious Connections", template: "%s · Conscious Connections" },
  description:
    "A community for LGBTQ+ women and non-binary people across the island of Ireland. Find local events, read stories and meet your people.",
  openGraph: { siteName: "Conscious Connections", locale: "en_IE", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#f1e9ff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IE" className={`${body.variable} ${heading.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
