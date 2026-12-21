import type { Metadata, Viewport } from "next";
import { Geist, Syne } from "next/font/google";
import "./globals.css";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { LedgerProvider } from "@/components/PrivacyLedger";

const display = Syne({
  weight: ["700", "800"],
  subsets: ["latin"],
  variable: "--font-syne",
  display: "swap",
});

const body = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Whatstat: your WhatsApp Wrapped",
  description:
    "Turn an exported WhatsApp chat into shareable year-in-review cards, computed entirely on your device. No uploads, no accounts, no server.",
  applicationName: "Whatstat",
  keywords: ["WhatsApp Wrapped", "WhatsApp stats", "chat analyzer", "privacy", "on-device"],
  openGraph: {
    title: "Whatstat: your WhatsApp Wrapped",
    description:
      "A Wrapped-style year in review for your WhatsApp chats, rendered as shareable cards on your device.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#09060a",
  width: "device-width",
  initialScale: 1,
};

// Production privacy guarantee: the browser refuses fetch/XHR/WebSocket/EventSource/beacon
// connections (connect-src 'none'). Navigations are not governed by connect-src; the policy
// is omitted in dev so HMR websockets work.
const PROD_CSP = [
  "default-src 'self'",
  "connect-src 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "media-src 'none'",
  "object-src 'none'",
  "worker-src 'self' blob:",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const isProd = process.env.NODE_ENV === "production";
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <head>
        {isProd ? <meta httpEquiv="Content-Security-Policy" content={PROD_CSP} /> : null}
      </head>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="btn btn-ghost btn-sm fixed left-4 top-4 z-[var(--z-toast)] -translate-y-24 focus:translate-y-0"
        >
          Skip to content
        </a>
        <LedgerProvider />
        <SiteNav />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
