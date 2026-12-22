"use client";
// The desk always shows the one thing to do next.
import { useState } from "react";
import { FAUCET_URL, type Game } from "@/lib/useGame";
import { FLOOR, FLOORS, NO_TURN, SYMBOLS, explorerTx, short } from "@/lib/chain";
import { ago, px, signed, tone, usd } from "@/lib/format";
import { useMarket } from "@/lib/market";
import { movePpm } from "@/lib/math";
import Crew from "./Crew";
import FaceOffs from "./FaceOffs";
import Floors, { useBusyFloors } from "./Floors";
import HowTo from "./HowTo";
import ResultCard from "./ResultCard";
import Ticket from "./Ticket";

/** Round 37 in docs/ROUNDS.md, held only because of the call: label, signature, on the rollup. */
const REAL_ROUND: [string, string, boolean][] = [
  ["call", "4kiw6AwYSEY1ZvWVFLVpTxdtcB5jG5fWodNEqLMbMVEmkeNbeS3di2K9pn37Dr5ZeYSQgg5WfhaZGrnZHCUWbwHH", true],
  ["drop", "4R8fFVyequFawe7RCyKQ2TirAGvpadFC8rYCeSpMWUHNzfmBqi52UAb238Kg5j3GnBoNNNXRUCbyNhBRKA9beoeC", true],
  ["trade", "5GvL7hBnRcg4h1rpgt74N9FJ4i8eKoqy5ZAzxvNxTfJP5FdNjoYZVgFUP2UZjxqfDyqERurc5jJXpwyC3U49PNVk", true],
  ["payout on Solana", "4kq1z7gJZLmXRXBXsFYwSPDJfE5cEtnGcUetCb2JmYwZQNsYEyULuaffrvPGELkxhZPrxgJJRodTJNJ7k6dKYjDr", false],
];

const GO = "btn btn-go min-h-14 text-xl";

export default function Desk({ game }: { game: Game }) {
  const { stage } = game;
  return (
    <div className="flex flex-col gap-3">
      {game.error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border-2 border-down bg-[#5c0f3c] px-3 py-2">
          <div className="flex-1">
            {game.error}
            {game.needsSol && game.player.me && (
              <p className="mt-1"><a className="font-bold underline" href={FAUCET_URL} target="_blank" rel="noreferrer">Open the Solana faucet</a><br /><span className="text-xs break-all select-all">{game.player.me}</span></p>
            )}
          </div>
          <button className="-m-1 min-h-8 px-2 font-bold" onClick={() => game.setError(null)} aria-label="Dismiss">×</button>
        </div>
      )}
      {stage === "intro" && <Intro game={game} />}
      {stage === "opening" && <Opening game={game} />}
      {stage === "loading" && <p className="text-mute">Loading your account…</p>}
      {stage === "deposit" && <Deposit game={game} />}
      {stage === "resume" && <Resume game={game} />}
      {(stage === "ready" || stage === "queued") && <Ready game={game} />}
      {(stage === "turn" || stage === "resolving") && <Ticket game={game} />}
    </div>
  );
}

/** Panel with a piece of art perched on its top edge. */
function Card({ art, title, className = "", children }: { art: string; title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`${className} panel mt-9 flex flex-col gap-3 px-4 pb-3 lg:mt-14`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={art} alt="" className="float -mt-10 -mb-2 h-20 self-center object-contain drop-shadow-[0_8px_8px_rgba(0,0,0,.6)] lg:-mt-14 lg:h-28" />
      <h2 className="display title-stroke text-center text-2xl lg:text-3xl">{title}</h2>
      {children}
    </section>
  );
}

function Intro({ game }: { game: Game }) {
  const { cab } = game;
  const { wallets, select } = game.player.wallet;
  const [open, setOpen] = useState(false);
  const win = cab?.recentWins[0];
  const stats: [number | undefined, string][] = [[cab?.capsules.filter((c) => c.active).length, "prizes inside"], [cab?.plays, "plays"], [cab?.wins, "prizes won"]];
  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-col gap-3 pb-2 text-center">
      <h1 className="flex flex-col items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/logo.webp" alt="Claw Street" width={900} height={723} className="stamp-in h-[clamp(130px,25dvh,250px)] w-auto drop-shadow-[0_10px_16px_rgba(0,0,0,.6)]" />
        <span className="display title-stroke mt-1 text-[1.35rem] leading-tight lg:text-[1.6rem]">Call the market. Work the claw. Own what you grab.</span>
      </h1>
      <Crew className="mx-auto h-[clamp(96px,16dvh,180px)] w-[min(100%,calc(clamp(96px,16dvh,180px)*2.1))]" />
      <dl className="panel grid grid-cols-3 px-2 py-2">
        {stats.map(([v, l]) => <div key={l} className="flex flex-col-reverse"><dt className="text-xs text-mute">{l}</dt><dd className="display title-stroke text-2xl">{v ?? "…"}</dd></div>)}
      </dl>
      {win && <p className="slime-bar flex max-lg:hidden items-center gap-2 px-3 py-1.5 text-left font-extrabold">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/trophy.webp" alt="" className="-my-2 h-8 w-auto" /><span className="flex-1 truncate">{short(win.player)} won {usd(win.usd)} in {SYMBOLS[win.mintIdx]}</span><span className="text-xs">{ago(game.now - win.ts)}</span></p>}
      <Floors className="overflow-hidden rounded-xl border-2 border-rail bg-pit/80" />
      <button className="btn btn-go min-h-16 text-3xl" disabled={!!game.busy} onClick={() => void game.playAsGuest()}>Play as guest</button>
      <p className="-mt-1 text-xs text-chalk">{FLOOR.id === 3 ? "Right call in the Pit: 55% at best. Wrong call: 25%." : "No wallet needed. Devnet demo tokens, no real value."}</p>
      {open ? (
        <div className="flex flex-wrap justify-center gap-2">
          {wallets.length ? wallets.map((w) => (
            <button key={w.adapter.name} className="btn" onClick={() => select(w.adapter.name)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.adapter.icon} alt="" className="size-5" />{w.adapter.name}
            </button>
          )) : <p>No Solana wallet found in this browser. Playing as guest works everywhere.</p>}
        </div>
      ) : <button className="min-h-11 self-center underline" onClick={() => setOpen(true)}>Connect a wallet instead</button>}
      <p className="text-xs text-mute max-lg:hidden short:hidden">A grab the market won, on chain: {REAL_ROUND.map(([label, sig, er]) => <a key={label} className="ml-1.5 inline-block py-1 text-chalk underline" href={explorerTx(sig, er)} target="_blank" rel="noreferrer">{label}</a>)}</p>
    </div>
  );
}

function Opening({ game }: { game: Game }) {
  return (
    <Card art="/art/crew_bat2.webp" title="Opening your account">
      <ol className="divide-y divide-rail rounded-xl bg-pit/60 px-3" aria-live="polite">
        {game.steps!.map((s) => (
          <li key={s.label} className={`flex items-center gap-3 py-2.5 ${s.state === "todo" ? "text-mute" : ""}`}>
            <span aria-hidden className={`size-3 shrink-0 rounded-full border-2 ${s.state === "done" ? "border-up bg-up" : s.state === "now" ? "animate-pulse border-jacket bg-jacket" : "border-rail"}`} />
            <span className="flex-1">{s.label}</span>
            <span className="text-xs text-mute">{s.state === "done" ? `${((s.ms ?? 0) / 1000).toFixed(1)} s` : s.state === "now" ? "working" : ""}</span>
          </li>
        ))}
      </ol>
      <p className="text-mute">Your turn does not start until you say so. Meanwhile:</p>
      <HowTo />
    </Card>
  );
}

function Deposit({ game }: { game: Game }) {
  const { player } = game;
  const left = player.profile?.credits ?? 0;
  const [n, setN] = useState(left ? 0 : 10);
  return (
    <Card art="/art/token.webp" title={left ? `You have ${left} ${left === 1 ? "credit" : "credits"} left` : "Buy credits"}>
      <p className="text-mute">One credit is one turn and costs {Number(FLOOR.price) / 1e6} demo dUSDC. The first 20 dUSDC are free. One signature opens the session. After that, playing needs no popups and no fees.</p>
      <div className="grid auto-cols-fr grid-flow-col gap-2" role="radiogroup" aria-label="Credits to buy">
        {(left ? [0, 5, 10, 20] : [5, 10, 20]).map((k) => (
          <button key={k} role="radio" aria-checked={n === k} onClick={() => setN(k)} className={`btn`}><span className="display text-2xl">{left ? `+${k}` : k}</span></button>
        ))}
      </div>
      <button className={GO} disabled={!!game.busy} onClick={() => void game.deposit(n)}>{game.busy ?? `Open session with ${left + n} credits`}</button>
      <p className="text-xs text-mute">You have {(Number(player.tokens[0]) / 1e6).toFixed(2)} dUSDC and {player.sol.toFixed(3)} SOL.</p>
      {game.claimable && <button className="btn" disabled={!!game.busy} onClick={() => void game.claimAll()}>Claim prizes still waiting on Solana</button>}
    </Card>
  );
}

function Resume({ game }: { game: Game }) {
  return (
    <Card art="/art/crew_slime.webp" title="Your last session expired">
      <p className="text-mute">Your credits and prizes are safe. Cash out with one signature, then open a new session.</p>
      <button className={GO} disabled={!!game.busy} onClick={() => void game.cashOut()}>{game.busy ?? "Cash out"}</button>
    </Card>
  );
}

function Ready({ game }: { game: Game }) {
  const { player, result, stage, queuePos, cab, busy } = game;
  const credits = player.profile?.credits ?? 0;
  const queued = stage === "queued";
  const ended = game.myTurn; // our clock ran out and the rollup has not cleared the turn yet
  const occupied = !!cab && cab.turnOwner !== NO_TURN && !ended;
  const floors = useBusyFloors();
  const free = occupied && !queued ? FLOORS.find((f) => f.id !== FLOOR.id && floors[f.id] === false) : undefined;
  return (
    <>
      {result ? <ResultCard game={game} result={result} /> : (
        <Card className={queued ? "" : "max-lg:hidden"} art={queued ? "/art/crew_bat.webp" : "/art/mascot_wave.webp"} title={queued ? `You are number ${queuePos + 1} in line` : `The claw is yours for ${FLOOR.secs} seconds`}>
          <div className="max-lg:hidden"><HowTo /></div>
        </Card>
      )}
      {credits > 0 || queued ? (
        <button className={GO} disabled={!!busy || queued || ended} onClick={() => void game.join()}>
          {busy ?? (ended ? "Time is up" : queued ? "Waiting for the claw" : result ? "Play again" : "Start my turn")}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {!queued && !busy && !ended && <img src="/art/token.webp" alt="" className="h-7 w-auto" />}
        </button>
      ) : (
        <button className={GO} disabled={!!busy} onClick={() => void game.cashOut()}>{busy ?? "Out of credits. Cash out to buy more"}</button>
      )}
      <p className="text-center text-xs text-mute">
        {credits} {credits === 1 ? "credit" : "credits"} left{occupied && !queued ? `. ${short(cab.turnOwner)} is playing, so you will join the line.` : ""}
      </p>
      {queued && <button className="min-h-11 self-center underline" disabled={!!busy} onClick={() => void game.leaveQueue()}>Leave the line and keep my credit</button>}
      {free && <a className="btn w-full" href={free.id === 1 ? "/" : `/?floor=${free.id}`}>{free.name} is free. Play there</a>}
      {occupied && cab.call.asset > 0 && <Watching game={game} />}
      <FaceOffs game={game} />
    </>
  );
}

function Watching({ game }: { game: Game }) {
  const { quotes } = useMarket();
  const { call, turnOwner } = game.cab!;
  const q = quotes[call.asset];
  const pnl = q ? call.side * movePpm(call.entry, q.price) : 0;
  return (
    <p className="panel px-3 py-2">
      <b>{short(turnOwner)}</b> is {call.side > 0 ? "long ▲" : "short ▼"} {SYMBOLS[call.asset]} from {px(call.entry)} <b className={tone(pnl)}>{signed(pnl / 1e4, 3)}%</b>
    </p>
  );
}
