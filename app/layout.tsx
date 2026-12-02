import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GIO CMC Intelligence — evidence-first crypto market agent",
  description: "AI research agent on the CoinMarketCap API: attention scanner, risk intelligence, smart alerts and comparisons. Every conclusion cites its CMC endpoint and timestamp.",
  icons: { icon: "/logo.svg" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#070b14" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
