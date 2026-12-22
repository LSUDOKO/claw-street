"use client";
import { useEffect, useState } from "react";
import type { Game } from "@/lib/useGame";
import { SYMBOLS } from "@/lib/chain";
import { arrow, px, signed, tone } from "@/lib/format";
import { recentPpm, useMarket } from "@/lib/market";
import { predict } from "@/lib/predict";
import AssetMark from "./AssetMark";
import GripGauge from "./GripGauge";
import PriceLine from "./PriceLine";

/** The order ticket for the turn being played: pick a side, then watch the move become grip. */
export default function Ticket({ game }: { game: Game }) {
  const { cab, claw, range, stage, busy, canControl, callMarket } = game;
  const { quotes } = useMarket();
  const [asset, setAsset] = useState(1);
  const open = !!cab?.call.asset;

  useEffect(() => {
    if (!canControl || open) return;
    const f = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^Digit[123]$/.test(e.code)) setAsset(Number(e.code[5]));
      else if (e.code === "KeyE") void callMarket(asset, 1);
      else if (e.code === "KeyQ") void callMarket(asset, -1);
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }); // reads the latest asset and handler on every render

  if (!cab || !range) return null;
  const { call } = cab;
  const p = predict(cab, claw, range, quotes);
  const pnl = open ? call.side * p.ppm : 0;

  return (
    <section aria-label="Order ticket" className="paper px-3 pt-3.5 pb-4 lg:px-4 lg:pb-5">
      {open ? (
        <>
          <div className="flex items-center gap-2">
            <span className={`stamp stamp-in text-xl ${call.side > 0 ? "up" : "down"}`}>{call.side > 0 ? "▲ Long" : "▼ Short"} {SYMBOLS[call.asset]}</span>
            <span className="ml-auto text-right leading-tight"><span className="text-xs text-ink2">Entry</span><br /><b>{px(call.entry)}</b></span>
          </div>
          <div className={`mt-1 flex items-center gap-3 ${tone(pnl)}`}>
            <PriceLine asset={call.asset} entry={call.entry} className="h-9 min-w-0 flex-1 lg:h-20" />
            <p className="display w-32 text-right text-3xl"><span aria-hidden className="text-base">{arrow(pnl)}</span> {signed(pnl / 1e4, 3)}%</p>
          </div>
        </>
      ) : stage === "resolving" ? <p className="display text-2xl">No market call this turn</p> : (
        <>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Market">
            {[1, 2, 3].map((a) => {
              const m = recentPpm(a);
              return (
                <button key={a} role="radio" aria-checked={asset === a} onClick={(e) => { setAsset(a); e.currentTarget.blur(); }}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-[3px] border-2 px-1 ${asset === a ? "border-ink bg-paper2" : "border-transparent bg-paper2/50 hover:border-ink/40"}`}>
                  <AssetMark asset={a} size={20} />
                  <span className="text-left leading-tight"><b>{SYMBOLS[a]}</b><br /><span className={`text-xs ${tone(m)}`}>{arrow(m)}{signed(m / 1e4, 3)}</span></span>
                </button>
              );
            })}
          </div>
          <div className="text-ink2 max-lg:hidden"><PriceLine asset={asset} className="mt-2 h-16 w-full" /></div>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {[-1, 1].map((side) => (
              <button key={side} disabled={!canControl || !!busy} onClick={(e) => { e.currentTarget.blur(); void callMarket(asset, side); }}
                className={`btn min-h-12 text-paper ${side > 0 ? "bg-upink hover:bg-[#0d6a45]" : "bg-downink hover:bg-[#b32a1a]"}`}>
                <span className="display text-2xl">{side > 0 ? "▲ Long" : "▼ Short"}</span>
                <kbd className="text-xs font-normal max-lg:hidden">{side > 0 ? "E" : "Q"}</kbd>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="rule mt-2.5 pt-2.5">
        <GripGauge aim={p.aim} boost={p.boost} grip={p.grip} />
        <p className="mt-2 text-xs text-ink2 max-lg:hidden">
          {p.capsule === null ? "Nothing under the claw yet. Put it over a capsule." : open ? "Every 0.001% your way adds 0.3 points of grip, up to 15." : "Right on your call, the claw grips harder. Wrong, it weakens."}
        </p>
      </div>
    </section>
  );
}
