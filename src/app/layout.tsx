import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Montserrat, Outfit } from "next/font/google";
import "./globals.css";
import { KaldorProvider } from "@/lib/kaldor-store";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-montserrat",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-outfit",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "COPPERLINE GYM — 3D Fly-Through & Club Operating System",
  description:
    "Scroll down the dark timber and copper aisle, inspect Strength Zone and plans, and run your entire gym — Daily Desk, rotating QR Gate, Coach Studio, UPI-to-GST Billing, and installable PWA — in one web app.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Copperline",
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
  themeColor: "#150B04",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${montserrat.variable} ${outfit.variable} ${jetbrains.variable}`}
    >
      <body className="bg-[var(--stage)] text-white selection:bg-[var(--apricot)] selection:text-[#2a1406]">
        <ServiceWorkerRegister />
        <KaldorProvider>{children}</KaldorProvider>
      </body>
    </html>
  );
}
