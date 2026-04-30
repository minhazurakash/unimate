import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import "./globals.css";
import { getSiteOrigin } from "@/lib/site-url";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const site = getSiteOrigin();
const canonicalUrl = `${site.origin}/`;

export const metadata: Metadata = {
  metadataBase: site,
  title: {
    default:
      "Unimate — Listen, advise, unwind | Friendly AI companion (Bangla & English)",
    template: "%s · Unimate",
  },
  description:
    "Unimate is a calm AI chat companion—a listener, mentor, advisor, and friend—for everyday chats, university stress, mixed Bangla/Banglish, feelings, friendships, choices, or just decompressing. Share the link—Open Graph previews work on WhatsApp, Facebook, X.",
  keywords: [
    "Unimate",
    "AI chat companion",
    "AI listener",
    "friendly AI companion",
    "Bangla chat AI",
    "Banglish AI",
    "AI advisor",
    "student chat companion",
    "mental wellness chat companion",
    "listening AI",
    "emotionally intelligent chatbot",
    "Groq Llama chat",
    "privacy conscious chat companion",
    "conversation AI",
    "AI friend app",
    "guided conversation",
  ],
  applicationName: "Unimate",
  creator: "Akash",
  alternates: { canonical: canonicalUrl },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: "/icons/icon.svg",
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: canonicalUrl,
    siteName: "Unimate",
    title: "Unimate — AI companion",
    description:
      "Listener, mentor, advisor, friend—in one calm chat. Open in browser to talk.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Unimate — AI companion",
    description:
      "Listener, mentor, and friend—in a modern chat UI. Share for a preview image.",
  },
  robots: { index: true, follow: true },
  referrer: "strict-origin-when-cross-origin",
  category: "social",
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#0f172a" }, { media: "(prefers-color-scheme: light)", color: "#4f46e5" }],
  colorScheme: "light dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
