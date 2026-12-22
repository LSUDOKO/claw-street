"use client";
import { useEffect, useRef, useState } from "react";
import { type View, useGame } from "@/lib/useGame";
import { useMarket } from "@/lib/market";
import { short } from "@/lib/chain";
import { isMuted, setMuted } from "@/lib/sound";
import Cabinet3D from "./Cabinet3D";
import Deck from "./Deck";
import Desk from "./Desk";
import HowTo from "./HowTo";
import Leaderboard from "./Leaderboard";
import Portfolio from "./Portfolio";
import ProofDrawer from "./ProofDrawer";
import Tape from "./Tape";

type Tab = "floor" | "portfolio" | "board" | "proof";
const TABS: [Tab, string][] = [["floor", "Floor"], ["portfolio", "Portfolio"], ["board", "Board"], ["proof", "Proof"]];
const VIEWS: [View, string][] = [["floor", "Front"], ["top", "Top"]];

export default function Game() {
  const game = useGame();
  const { cab, player, stage, view, toast } = game;
  const { live } = useMarket();
  const [tab, setTab] = useState<Tab>("floor");
  const [mute, setMute] = useState(isMuted());
  const [reduced, setReduced] = useState(false);
  const help = useRef<HTMLDialogElement>(null);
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
    <div className="mx-auto flex h-dvh max-w-[1720px] flex-col overflow-hidden">
      <header className="flex min-h-13 flex-wrap items-center gap-x-3 border-b border-rail px-3 lg:flex-nowrap lg:px-4">
        <p className="display flex items-center gap-2 text-2xl whitespace-nowrap uppercase">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.png" alt="" width={28} height={28} className="rounded-[4px]" />Claw Street
        </p>
        <div className="flex min-w-0 max-lg:order-last max-lg:-mx-3 max-lg:h-9 max-lg:w-[calc(100%+24px)] max-lg:border-t max-lg:border-rail lg:flex-1 lg:justify-center"><Tape /></div>
        <nav className="ml-auto flex items-center gap-1 lg:ml-0">
          <span className={`mr-1 text-xs ${live ? "up" : "text-mute"}`} title="Oracle feed"><span aria-hidden>●</span> <span className="max-sm:sr-only">{live ? "Live" : "Connecting"}</span></span>
          {player.me && <button className="min-h-11 px-2 text-xs text-mute underline" onClick={player.leave} title="Leave this wallet">{player.guest && "Guest "}<span className={player.guest ? "max-lg:hidden" : ""}>{short(player.me)}</span></button>}
          <button className="min-h-11 min-w-11 px-1 text-xs text-mute hover:text-chalk" aria-pressed={mute} onClick={() => { setMuted(!mute); setMute(!mute); }}>{mute ? "Sound off" : "Sound on"}</button>
          <button className="min-h-11 min-w-11 text-lg font-bold text-mute hover:text-chalk" aria-label="How it works" onClick={() => help.current?.showModal()}>?</button>
        </nav>
      </header>

      <main className="grid min-h-0 flex-1 gap-3 p-3 max-lg:flex max-lg:flex-col max-lg:gap-2 max-lg:p-2 lg:grid-cols-[270px_minmax(0,1fr)_270px] xl:grid-cols-[340px_minmax(0,1fr)_340px]">
        <div className={`scroll max-lg:order-2 max-lg:shrink-0 max-lg:max-h-[58%] lg:min-h-0 ${on("floor")}`}><Desk game={game} /></div>

        <div className={`flex min-h-0 flex-col gap-3 max-lg:order-1 max-lg:flex-1 ${on("floor")}`}>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[4px] border border-rail">
          <div className="relative min-h-0 flex-1 bg-[radial-gradient(ellipse_at_50%_35%,#1c3b40,var(--color-pit)_75%)]">
            <Cabinet3D cabinet={cab} claw={game.claw} view={view} anim={game.anim} range={game.range} reduced={reduced} />
            {!cab && <p className="absolute inset-x-0 top-1/2 text-center text-mute">{game.offline ? "Can't reach the machine right now. Retrying…" : "Connecting to the machine…"}</p>}
            <div aria-live="polite" className="pointer-events-none absolute inset-x-2 top-2 flex justify-center">
              {toast && <p key={toast.text} className={`toast rounded-[4px] border border-current bg-pit/95 px-3 py-2 font-bold ${toast.tone}`}>{toast.text}</p>}
            </div>
          </div>
          <div className="flex min-h-10 items-center justify-between border-t border-rail pl-3">
            <p className="text-xs text-mute">Devnet demo tokens, no real value</p>
            {player.me && (
              <div className="flex self-stretch" role="group" aria-label="Camera">
                {VIEWS.map(([v, label]) => <button key={v} aria-pressed={view === v} onClick={(e) => { game.setView(v); e.currentTarget.blur(); }} className={`min-w-14 border-l border-rail px-3 text-xs font-bold ${view === v ? "bg-steel2 text-jacket" : "text-mute hover:text-chalk"}`}>{label}</button>)}
              </div>
            )}
          </div>
          </div>
          <div className="max-lg:hidden"><Deck game={game} /></div>
        </div>
        {playing && <div className="order-3 lg:hidden"><Deck game={game} /></div>}

        <aside className={`flex min-h-0 flex-col gap-3 max-lg:flex-1 ${tab === "floor" ? "max-lg:hidden" : ""}`}>
          <div className={on("portfolio")}><Portfolio game={game} /></div>
          <div className={`panel flex min-h-0 flex-1 flex-col ${tab === "portfolio" ? "max-lg:hidden" : ""}`}>
            <div className="flex border-b border-rail max-lg:hidden" role="tablist">
              {TABS.slice(2).map(([t, label]) => {
                const active = t === "proof" ? tab === "proof" : tab !== "proof";
                return <button key={t} role="tab" aria-selected={active} onClick={() => setTab(t)} className={`min-h-11 flex-1 font-bold ${active ? "border-b-2 border-jacket" : "text-mute"}`}>{t === "board" ? "Leaderboard" : label}</button>;
              })}
            </div>
            <div className="scroll min-h-0 flex-1">{tab === "proof" ? <ProofDrawer game={game} /> : <Leaderboard cab={cab} me={player.me} now={game.now} />}</div>
          </div>
        </aside>
      </main>

      {!playing && (
        <nav aria-label="Sections" className="grid grid-cols-4 border-t border-rail lg:hidden">
          {TABS.map(([t, label]) => <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => setTab(t)} className={`min-h-12 border-t-2 text-xs font-bold ${tab === t ? "border-jacket" : "border-transparent text-mute"}`}>{label}</button>)}
        </nav>
      )}

      <dialog ref={help} onClick={(e) => { if (e.target === help.current) help.current.close(); }} className="panel m-auto w-[min(440px,calc(100vw-24px))] p-5 text-chalk">
        <h2 className="display mb-3 text-4xl">How it works</h2>
        <HowTo />
        <p className="mt-3 text-mute">Grip is your aim plus your trade. The market can move it 15 points either way. When SOL moves 0.03%, the floor can tilt and slide every capsule.</p>
        <p className="mt-2 text-mute">Sealed capsules hide a prize worth between $0.35 and $20 until someone wins them.</p>
        <p className="mt-2 text-mute">Everything runs on Solana devnet with demo tokens. Nothing here has real value.</p>
        <button className="btn btn-go mt-4 w-full" onClick={() => help.current?.close()}>Got it</button>
      </dialog>
    </div>
  );
}
