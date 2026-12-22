import type { Metadata, Viewport } from "next";
import { Luckiest_Guy, Nunito } from "next/font/google";
import "./globals.css";
import Providers from "@/components/Providers";

const lucky = Luckiest_Guy({ weight: "400", subsets: ["latin"], variable: "--font-lucky" });
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito" });

const title = "Claw Street: a live trade lifts the prize";
const description = "Grab a prize and go long or short on SOL, BTC or ETH. The live price lifts it to 100% or drops it at 0%. No dice. Every prize is a position you can trade or cash out. Devnet demo tokens, no real value.";
export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  title,
  description,
  manifest: "/manifest.webmanifest",
  openGraph: { title, description, images: ["/og.png"], type: "website" },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14041f" };

// If the app has not started after 12 seconds, a script was lost on the way or replaced by a new
// deploy. Reload, at most twice; whatever already arrived comes from the cache.
const retry = `setTimeout(function(){try{var n=+sessionStorage.retry||0;if(document.getElementById("opening")){if(n<2){sessionStorage.retry=n+1;location.reload()}}else sessionStorage.removeItem("retry")}catch(e){}},12000)`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${lucky.variable} ${nunito.variable}`}>
      <body><script dangerouslySetInnerHTML={{ __html: retry }} /><Providers>{children}</Providers></body>
    </html>
  );
}
