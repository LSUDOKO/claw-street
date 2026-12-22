import type { Metadata, Viewport } from "next";
import { Archivo, Big_Shoulders } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";

const big = Big_Shoulders({ subsets: ["latin"], variable: "--font-big" });
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

const title = "Claw Street: the claw machine powered by the market";
const description = "Go long or short on SOL, BTC or ETH. If you are right, the claw grips harder. Every prize is a live position you can trade or cash out. Devnet demo tokens, no real value.";
export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  title,
  description,
  manifest: "/manifest.webmanifest",
  openGraph: { title, description, images: ["/og.png"], type: "website" },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a1719" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${big.variable} ${archivo.variable}`}>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
