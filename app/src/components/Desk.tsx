"use client";
// The desk always shows the one thing to do next.
import { useState } from "react";
import { FAUCET_URL, type Game } from "@/lib/useGame";
import { NO_TURN, SYMBOLS, short } from "@/lib/chain";
import { px, signed, tone } from "@/lib/format";
import { useMarket } from "@/lib/market";
import { movePpm } from "@/lib/math";
import HowTo from "./HowTo";
import ResultCard from "./ResultCard";
import Ticket from "./Ticket";

const GO = "btn btn-go min-h-14 text-lg";

export default function Desk({ game }: { game: Game }) {
  const { stage } = game;
  return (
    <div className="flex flex-col gap-3">
      {game.error && (
        <div role="alert" className="flex items-start gap-3 rounded-[4px] border border-down bg-steel px-3 py-2">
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

function Intro({ game }: { game: Game }) {
  const { wallets, select } = game.player.wallet;
  const [open, setOpen] = useState(false);
  return (
    <>
      <h1 className="display text-[2.6rem] lg:text-[2.35rem] xl:text-[2.9rem]">Call the market.<br />Work the claw.<br /><span className="text-jacket">Own what you grab.</span></h1>
      <p className="text-base text-mute max-lg:hidden">A claw machine that runs on live prices. When your trade is right, the claw grips harder.</p>
      <button className={GO} disabled={!!game.busy} onClick={() => void game.playAsGuest()}>Play as guest</button>
      <p className="-mt-1 text-center text-xs text-mute">No wallet needed. Devnet demo tokens, no real value.</p>
      <div className="max-lg:hidden"><HowTo /></div>
      {open ? (
        <div className="flex flex-wrap gap-2">
          {wallets.length ? wallets.map((w) => (
            <button key={w.adapter.name} className="btn btn-line" onClick={() => select(w.adapter.name)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.adapter.icon} alt="" className="size-5" />{w.adapter.name}
            </button>
          )) : <p className="text-mute">No Solana wallet found in this browser. Playing as guest works everywhere.</p>}
        </div>
      ) : <button className="min-h-11 self-center text-mute underline" onClick={() => setOpen(true)}>Connect a wallet instead</button>}
    </>
  );
}

function Opening({ game }: { game: Game }) {
  return (
    <>
      <h2 className="display text-4xl">Opening your account</h2>
      <ol className="panel divide-y divide-rail px-3" aria-live="polite">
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
    </>
  );
}

function Deposit({ game }: { game: Game }) {
  const { player } = game;
  const left = player.profile?.credits ?? 0;
  const [n, setN] = useState(left ? 0 : 10);
  return (
    <>
      <h2 className="display text-4xl">{left ? `You have ${left} ${left === 1 ? "credit" : "credits"} left` : "Buy credits"}</h2>
      <p className="text-mute">One credit is one turn and costs 1 demo dUSDC. The first 20 dUSDC are free. One signature opens the session. After that, playing needs no popups and no fees.</p>
      <div className="grid auto-cols-fr grid-flow-col gap-2" role="radiogroup" aria-label="Credits to buy">
        {(left ? [0, 5, 10, 20] : [5, 10, 20]).map((k) => (
          <button key={k} role="radio" aria-checked={n === k} onClick={() => setN(k)} className={`btn btn-line ${n === k ? "!border-jacket" : ""}`}><span className="display text-2xl">{left ? `+${k}` : k}</span></button>
        ))}
      </div>
      <button className={GO} disabled={!!game.busy} onClick={() => void game.deposit(n)}>{game.busy ?? `Open session with ${left + n} credits`}</button>
      <p className="text-xs text-mute">You have {(Number(player.tokens[0]) / 1e6).toFixed(2)} dUSDC and {player.sol.toFixed(3)} SOL.</p>
      {game.claimable && <button className="btn btn-line" disabled={!!game.busy} onClick={() => void game.claimAll()}>Claim prizes still waiting on Solana</button>}
    </>
  );
}

function Resume({ game }: { game: Game }) {
  return (
    <>
      <h2 className="display text-4xl">Your last session expired</h2>
      <p className="text-mute">Your credits and prizes are safe. Cash out with one signature, then open a new session.</p>
      <button className={GO} disabled={!!game.busy} onClick={() => void game.cashOut()}>{game.busy ?? "Cash out"}</button>
    </>
  );
}

function Ready({ game }: { game: Game }) {
  const { player, result, stage, queuePos, cab, busy } = game;
  const credits = player.profile?.credits ?? 0;
  const queued = stage === "queued";
  const occupied = !!cab && cab.turnOwner !== NO_TURN;
  return (
    <>
      {result ? <ResultCard game={game} result={result} /> : (
        <>
          <h2 className="display text-4xl lg:text-5xl">{queued ? `You are number ${queuePos + 1} in line` : "The claw is yours for 25 seconds"}</h2>
          <div className="max-lg:hidden"><HowTo /></div>
        </>
      )}
      {credits > 0 || queued ? (
        <button className={GO} disabled={!!busy || queued} onClick={() => void game.join()}>
          {busy ?? (queued ? "Waiting for the claw" : result ? "Play again" : "Start my turn")}
          {!queued && !busy && <span className="font-normal">1 credit</span>}
        </button>
      ) : (
        <button className={GO} disabled={!!busy} onClick={() => void game.cashOut()}>{busy ?? "Out of credits. Cash out to buy more"}</button>
      )}
      <p className="text-center text-xs text-mute">
        {credits} {credits === 1 ? "credit" : "credits"} left{occupied && !queued ? `. ${short(cab.turnOwner)} is playing, so you will join the line.` : ""}
      </p>
      {occupied && cab.call.asset > 0 && <Watching game={game} />}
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
