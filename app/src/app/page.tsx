"use client";
import dynamic from "next/dynamic";

// Wallets, WebGL and websockets only exist in the browser.
const Game = dynamic(() => import("@/components/Game"), {
  ssr: false,
  loading: () => <p className="display grid h-dvh place-items-center text-3xl text-mute">Opening the floor…</p>,
});

export default function Page() {
  return <Game />;
}
