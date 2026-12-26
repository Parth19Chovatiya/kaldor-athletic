import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";
import { SmoothScrollProvider } from "@/motion/SmoothScrollProvider";
import { KaldorProvider } from "@/lib/kaldor-store";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KALDOR ATHLETIC — Sunlit Strength & Wellness Club",
  description:
    "An architectural wellness and strength club built for quiet strength. All-in-one club showcase, digital member pass, QR gate, and UPI/GST operations.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.svg",
    apple: "/icons/icon-192.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#F6F3EE",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="bg-[var(--bg)] text-[var(--ink)] selection:bg-[var(--accent)] selection:text-[var(--surface)]">
        <ServiceWorkerRegister />
        <SmoothScrollProvider>
          <KaldorProvider>{children}</KaldorProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
