"use client";
import dynamic from "next/dynamic";

// Wallets, WebGL and websockets only exist in the browser.
const Game = dynamic(() => import("@/components/Game").catch(() => new Promise<never>(() => {})), { // a lost script keeps the loading screen, and layout.tsx reloads
  ssr: false,
  // This is in the static HTML, so a slow connection sees what the game is right away
  loading: () => (
    <div id="opening" className="flex h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/art/logo.webp" alt="Claw Street" width={900} height={723} fetchPriority="high" className="h-[clamp(130px,25dvh,250px)] w-auto" />
      <p className="display title-stroke text-[1.35rem] leading-tight">Call the market. Work the claw. Own what you grab.</p>
      <p className="text-mute">Opening the floor…</p>
    </div>
  ),
});

export default function Page() {
  return <Game />;
}
