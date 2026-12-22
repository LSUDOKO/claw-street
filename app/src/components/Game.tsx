"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { type View, useGame } from "@/lib/useGame";
import { useMarket } from "@/lib/market";
import { short } from "@/lib/chain";
import { isMuted, setMuted } from "@/lib/sound";
import Deck from "./Deck";
import Desk from "./Desk";
import Floors from "./Floors";
import HowTo from "./HowTo";
import Leaderboard from "./Leaderboard";
import Portfolio from "./Portfolio";
import ProofDrawer from "./ProofDrawer";
import Tape from "./Tape";

// three.js is the largest part of the app, and the buttons work without it
const Cabinet3D = dynamic(() => import("./Cabinet3D"), { ssr: false, loading: () => <p className="grid h-full place-items-center text-mute">Stocking the machine…</p> });

type Tab = "floor" | "portfolio" | "board" | "proof";
const TABS: [Tab, string][] = [["floor", "Floor"], ["portfolio", "Portfolio"], ["board", "Board"], ["proof", "Proof"]];
const VIEWS: [View, string][] = [["floor", "Front"], ["top", "Top"]];

// Marquee bulbs along the gold frame, clockwise from the top left
const BULBS = Array.from({ length: 40 }, (_, i) => {
  const side = Math.floor(i / 10), at = `${(i % 10) * 9 + 9.5}%`;
  return <i key={i} style={[{ top: 6, left: at }, { right: 6, top: at }, { bottom: 6, left: at }, { left: 6, top: at }][side]} />;
});

export default function Game() {
  const game = useGame();
  const { cab, player, stage, view, toast } = game;
  const { live } = useMarket();
  const [tab, setTab] = useState<Tab>("floor");
  const [mute, setMute] = useState(isMuted());
  const [reduced, setReduced] = useState(false);
  const help = useRef<HTMLDialogElement>(null);
  const intro = stage === "intro";
  const playing = stage === "turn" || stage === "resolving";

  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const f = () => setReduced(m.matches);
    f(); m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  useEffect(() => { if (playing) setTab("floor"); }, [playing]);

  const on = (t: Tab) => (tab === t ? "" : "max-lg:hidden");
  return (
    <div className="scene h-dvh"><div className="mx-auto flex h-full max-w-[1720px] flex-col overflow-hidden">
      <header className="flex min-h-13 flex-wrap items-center gap-x-2 px-3 lg:min-h-16 lg:flex-nowrap lg:px-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/logo.webp" alt="Claw Street" width={900} height={723} className={`h-12 w-auto drop-shadow-[0_4px_5px_rgba(0,0,0,.6)] lg:h-15 ${intro ? "invisible" : ""}`} />
        <div className="flex min-w-0 max-lg:order-last max-lg:h-8 max-lg:w-full max-lg:rounded-full max-lg:border-2 max-lg:border-brass max-lg:bg-pit/90 lg:flex-1 lg:justify-center"><Tape /></div>
        <nav className="ml-auto flex items-center gap-1.5 lg:ml-0">
          {player.profile && <span className="pill font-extrabold" title="Play credits">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/art/token.webp" alt="Credits" className="h-6 w-auto" />{player.profile.credits}</span>}
          <span className={`mr-1 text-xs ${live ? "up" : "text-mute"}`} title="Oracle feed"><span aria-hidden>●</span> <span className="max-sm:sr-only">{live ? "Live" : "Connecting"}</span></span>
          {player.me && <button className="min-h-11 px-2 text-xs underline" onClick={player.leave} title="Leave this wallet">{player.guest && "Guest "}<span className={player.guest ? "max-lg:hidden" : ""}>{short(player.me)}</span></button>}
          <button className="btn !min-h-10 !px-2.5" aria-label={mute ? "Sound is off" : "Sound is on"} onClick={() => { setMuted(!mute); setMute(!mute); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 9.500v5h3.500L12 19V5L7.500 9.500z" fill="currentColor" />{mute ? <path d="M16 9.500l5 5m0-5l-5 5" /> : <path d="M15.500 9a4.200 4.200 0 010 6M18 6.500a7.800 7.800 0 010 11" />}</svg></button>
          <button className="btn !min-h-10 !px-3.5 text-lg" aria-label="How it works" onClick={() => help.current?.showModal()}>?</button>
        </nav>
      </header>

      <main className={`grid min-h-0 flex-1 gap-3 p-3 max-lg:flex max-lg:flex-col max-lg:gap-2 max-lg:p-2 ${intro ? "lg:grid-cols-[minmax(400px,.8fr)_minmax(0,1.2fr)] lg:gap-8 lg:px-8" : "lg:grid-cols-[280px_minmax(0,1fr)_280px] xl:grid-cols-[340px_minmax(0,1fr)_340px]"}`}>
        <div className={`scroll p-1 pb-3 max-lg:order-2 lg:min-h-0 ${intro ? "max-lg:flex-1" : "max-lg:max-h-[62%] max-lg:shrink-0"} ${on("floor")}`}><Desk game={game} /></div>

        <div className={`flex min-h-0 flex-col gap-3 max-lg:order-1 max-lg:flex-1 ${intro ? "max-lg:hidden" : on("floor")}`}>
          <div className="cabinet m-1 flex min-h-0 flex-1 flex-col"><div className="bulbs" aria-hidden>{BULBS}</div>
          <div className="cabinet-inner flex min-h-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1">
            <Cabinet3D cabinet={cab} claw={game.claw} view={view} anim={game.anim} range={game.range} reduced={reduced} lift={game.lift} asset={game.pick.asset} />
            {!cab && <p className="absolute inset-x-0 top-1/2 text-center text-mute">{game.offline ? "Can't reach the machine right now. Retrying…" : "Connecting to the machine…"}</p>}
            <div aria-live="polite" className="pointer-events-none absolute inset-x-2 top-2 flex justify-center">
              {toast && <p key={toast.text} className={`toast rounded-2xl border-2 border-current bg-pit/95 px-3 py-2 font-extrabold ${toast.tone}`}>{toast.text}</p>}
            </div>
          </div>
          <div className="flex min-h-10 items-center short:min-h-7 justify-between border-t-2 border-ink bg-steel pl-3">
            {player.me ? <Floors locked={playing || stage === "queued" || stage === "opening"} className="self-stretch max-lg:-ml-3" /> : <p className="text-xs text-mute">Devnet demo tokens, no real value</p>}
            {player.me && (
              <div className="flex self-stretch" role="group" aria-label="Camera">
                {VIEWS.map(([v, label]) => <button key={v} aria-pressed={view === v} onClick={(e) => { game.setView(v); e.currentTarget.blur(); }} className={`min-w-14 border-l border-rail px-3 text-xs font-bold ${view === v ? "bg-jacket text-ink" : "text-chalk hover:bg-steel2"}`}>{label}</button>)}
              </div>
            )}
          </div>
          </div>
          </div>
          <div className={intro ? "hidden" : "px-1 pb-1 max-lg:hidden"}><Deck game={game} /></div>
        </div>
        {playing && <div className="order-3 lg:hidden"><Deck game={game} /></div>}

        <aside className={`flex min-h-0 flex-col gap-3 max-lg:flex-1 p-1 ${intro ? "hidden" : tab === "floor" ? "max-lg:hidden" : ""}`}>
          {toast && <p role="status" className={`toast rounded-2xl border-2 border-current bg-pit/95 px-3 py-2 text-center font-extrabold lg:hidden ${toast.tone}`}>{toast.text}</p>}
          <div className={on("portfolio")}><Portfolio game={game} /></div>
          <div className={`panel flex min-h-0 flex-1 flex-col overflow-hidden ${tab === "portfolio" ? "max-lg:hidden" : ""}`}>
            <div className="flex border-b border-rail max-lg:hidden" role="tablist">
              {TABS.slice(2).map(([t, label]) => {
                const active = t === "proof" ? tab === "proof" : tab !== "proof";
                return <button key={t} role="tab" aria-selected={active} onClick={() => setTab(t)} className={`min-h-11 flex-1 font-bold ${active ? "border-b-3 border-jacket text-jacket" : "text-mute"}`}>{t === "board" ? "Leaderboard" : label}</button>;
              })}
            </div>
            <div className="scroll min-h-0 flex-1">{tab === "proof" ? <ProofDrawer game={game} /> : <Leaderboard cab={cab} me={player.me} now={game.now} />}</div>
          </div>
        </aside>
      </main>

      {!playing && !intro && (
        <nav aria-label="Sections" className="grid grid-cols-4 border-t-2 border-brass bg-steel lg:hidden">
          {TABS.map(([t, label]) => <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => setTab(t)} className={`min-h-12 border-t-2 text-xs font-bold ${tab === t ? "border-jacket text-jacket" : "border-transparent"}`}>{label}</button>)}
        </nav>
      )}

      <dialog ref={help} onClick={(e) => { if (e.target === help.current) help.current.close(); }} className="panel m-auto w-[min(440px,calc(100vw-24px))] p-5 text-chalk">
        <h2 className="display title-stroke mb-3 text-3xl">How it works</h2>
        <HowTo />
        <p className="mt-3 text-mute">Aim sets your starting grip. After that, every second a new oracle price moves the grip: up when it moves your way, down when it moves against you. Late moves count for more. 100% wins the prize, 0% drops it. Nothing decided after 30 seconds? Then the VRF rolls once against the grip you have left.</p>
        <p className="mt-2 text-mute">On Floors 1 and 2, perfect aim starts you at 80%. In the Pit it starts you at 40%, so you need the market more. Pit turns last 60 seconds and cost 0.6 dUSDC. When SOL moves 0.03%, the floor can tilt and slide every capsule.</p>
        <p className="mt-2 text-mute">In a face-off you stake one play against another player on the other side of the same price. After 20 seconds the price alone decides, and the winner takes both plays.</p>
        <p className="mt-2 text-mute">Sealed capsules hide a prize worth between $0.35 and $20 until someone wins them.</p>
        <p className="mt-2 text-mute">Everything runs on Solana devnet with demo tokens. Nothing here has real value.</p>
        <button className="btn btn-go mt-4 w-full text-lg" onClick={() => help.current?.close()}>Got it</button>
      </dialog>
    </div></div>
  );
}
