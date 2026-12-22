"use client";
import { useState } from "react";
import type { Game } from "@/lib/useGame";
import { MINT_KEYS, PLAY_PRICE } from "@/lib/chain";
import { amountOf, arrow, signed, tone, units, usd } from "@/lib/format";
import { useMarket } from "@/lib/market";
import { quoteTrade, unitsToUsd } from "@/lib/math";
import AssetMark from "./AssetMark";

const ASSETS = [0, 1, 2, 3];

/** What you hold in the machine, marked to market, and the two things you can do with it. */
export default function Portfolio({ game }: { game: Game }) {
  const { player, busy, spent, stage } = game;
  const { quotes } = useMarket();
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState(1);
  const [part, setPart] = useState(100);
  const value = (a: number, amount: bigint) => (quotes[a] ? unitsToUsd(a, amount, quotes[a].price) : 0n);
  const pending = player.delegated || game.claimable ? player.profile?.pending ?? [] : [];
  const held = ASSETS.filter((a) => (pending[a] ?? 0n) > 0n);
  const wallet = ASSETS.filter((a) => a > 0 && player.tokens[a] > 0n);
  const total = held.reduce((s, a) => s + value(a, pending[a]), 0n);
  const pnl = Number(total) - spent * Number(PLAY_PRICE);
  const playing = stage === "turn" || stage === "resolving" || stage === "queued";

  const src = from !== null && held.includes(from) ? from : null;
  const dst = to === src ? (src === 1 ? 2 : 1) : to;
  const amount = src === null ? 0n : (pending[src] * BigInt(part)) / 100n;
  const out = src !== null && quotes[src] && quotes[dst] ? quoteTrade(src, dst, amount, quotes[src].price, quotes[dst].price) : 0n;

  return (
    <section aria-label="Portfolio" className="panel flex flex-col">
      <header className="flex items-end justify-between px-3 pt-3 pb-2">
        <div>
          <h2 className="text-mute">Portfolio</h2>
          <p className="display text-4xl">{usd(total)}</p>
        </div>
        {player.delegated && (
          <p className="text-right text-xs text-mute">Against {spent} {spent === 1 ? "credit" : "credits"} played<br />
            <b className={`text-base ${tone(pnl)}`}><span aria-hidden className="text-xs">{arrow(pnl)}</span> {signed(pnl / 1e6, 2)}</b>
          </p>
        )}
      </header>
      {held.length ? (
        <ul className="border-t border-rail">
          {held.map((a) => (
            <li key={a} className="flex min-h-13 items-center gap-2.5 border-b border-rail px-3">
              <AssetMark asset={a} size={26} />
              <span className="flex-1 leading-tight"><b>{MINT_KEYS[a]}</b><br /><span className="text-xs text-mute">{units(a, pending[a])}</span></span>
              <span key={String(quotes[a]?.price)} className={`rounded-sm px-1 font-bold ${quotes[a]?.move ? (quotes[a].move > 0 ? "tick-up" : "tick-down") : ""}`}>{usd(value(a, pending[a]), 3)}</span>
              {player.delegated && <button className="btn btn-line px-3" aria-expanded={src === a} onClick={() => setFrom(src === a ? null : a)}>Trade</button>}
            </li>
          ))}
        </ul>
      ) : <p className="border-t border-rail px-3 py-3 text-mute">Nothing held yet. A capsule you win lands here as a live position.</p>}

      {src !== null && (
        <form className="space-y-2 border-b border-rail bg-steel2 px-3 py-3" onSubmit={(e) => { e.preventDefault(); void game.trade(src, dst, amount); }}>
          <div className="flex items-center gap-2">
            <span className="flex-1">Sell {MINT_KEYS[src]} for</span>
            <select aria-label="Buy asset" value={dst} onChange={(e) => setTo(Number(e.target.value))} className="min-h-11 rounded-[4px] border border-rail bg-steel px-2 font-bold">
              {ASSETS.filter((a) => a !== src).map((a) => <option key={a} value={a}>{MINT_KEYS[a]}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Amount to sell">
            {[25, 50, 100].map((k) => <button type="button" key={k} role="radio" aria-checked={part === k} onClick={() => setPart(k)} className={`btn btn-line ${part === k ? "!border-jacket" : ""}`}>{k}%</button>)}
          </div>
          <button className="btn btn-go w-full" disabled={!!busy || out === 0n || !player.actor}>{busy ?? `Get ${amountOf(dst, out)}`}</button>
          <p className="text-xs text-mute">Oracle price less 0.5% spread. Fills only within 1% of this quote.</p>
        </form>
      )}

      {player.delegated && (
        <div className="p-3">
          <button className="btn btn-line w-full" disabled={!!busy || playing || !held.length} onClick={() => void game.cashOut()}>{busy ?? "Cash out to my wallet"}</button>
          {(playing || !held.length) && <p className="mt-1.5 text-center text-xs text-mute">{held.length ? "Finish your turn first." : "Opens once you hold a prize. Unused credits stay in your account."}</p>}
        </div>
      )}
      {wallet.length > 0 && (
        <p className="border-t border-rail px-3 py-2 text-xs text-mute">In your wallet: {wallet.map((a) => amountOf(a, player.tokens[a])).join(", ")}</p>
      )}
    </section>
  );
}
