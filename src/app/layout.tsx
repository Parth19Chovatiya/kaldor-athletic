import type { Metadata, Viewport } from "next";
import { Caveat, DM_Sans, Fraunces, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { KaldorProvider } from "@/lib/kaldor-store";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-caveat",
  display: "swap",
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kaldor Athletic | Strength & Recovery Club, Gandhinagar",
  description:
    "Sunlit strength and recovery club in Gandhinagar. Interactive room walk-through, live floor status, rotating QR keycard, coach programming, GST billing, and installable mobile app.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Kaldor",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#F4EFE6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${dmSans.variable} ${caveat.variable} ${ibmMono.variable}`}
    >
      <body className="bg-[var(--bg)] text-[var(--ink)] selection:bg-[var(--accent)] selection:text-[var(--surface)]">
        <ServiceWorkerRegister />
        <KaldorProvider>{children}</KaldorProvider>
      </body>
    </html>
  );
}
