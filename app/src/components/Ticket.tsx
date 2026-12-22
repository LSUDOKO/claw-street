"use client";
import { useEffect } from "react";
import type { Game } from "@/lib/useGame";
import { LIFT, SYMBOLS } from "@/lib/chain";
import { arrow, px, signed, tone } from "@/lib/format";
import { recentPpm, useMarket } from "@/lib/market";
import { movePpm } from "@/lib/math";
import { predict } from "@/lib/predict";
import AssetMark from "./AssetMark";
import GripGauge from "./GripGauge";
import PriceLine from "./PriceLine";

/** The order ticket: pick a market and a side, drop, then watch the price carry the prize. */
export default function Ticket({ game }: { game: Game }) {
  const { cab, claw, range, stage, canControl, pick, setPick, lift } = game;
  useMarket();
  useEffect(() => {
    if (!canControl) return;
    const f = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^Digit[123]$/.test(e.code)) setPick({ ...pick, asset: Number(e.code[5]) });
      else if (e.code === "KeyE") setPick({ ...pick, side: 1 });
      else if (e.code === "KeyQ") setPick({ ...pick, side: -1 });
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }); // reads the latest pick on every render

  if (!cab || !range) return null;
  if (lift) return <Hanging game={game} />;
  const p = predict(cab, claw, range);
  return (
    <section aria-label="Order ticket" className="panel px-3 py-3 short:py-2 lg:px-4 lg:py-4">
      {stage === "resolving" ? <p className="display text-2xl">Closing the claw</p> : (
        <>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Market">
            {[1, 2, 3].map((a) => {
              const m = recentPpm(a);
              return (
                <button key={a} role="radio" aria-checked={pick.asset === a} onClick={(e) => { setPick({ ...pick, asset: a }); e.currentTarget.blur(); }}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 px-1 ${pick.asset === a ? "border-jacket bg-pit" : "border-transparent bg-pit/50 hover:border-rail"}`}>
                  <span className="lg:max-xl:hidden"><AssetMark asset={a} size={20} /></span>
                  <span className="text-left leading-tight"><b>{SYMBOLS[a]}</b><br /><span className={`text-xs ${tone(m)}`}>{arrow(m)}{signed(m / 1e4, 3)}</span></span>
                </button>
              );
            })}
          </div>
          <div className="text-mute max-lg:hidden"><PriceLine asset={pick.asset} className="mt-2 h-16 w-full" /></div>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Side">
            {[-1, 1].map((side) => (
              <button key={side} role="radio" aria-checked={pick.side === side} disabled={!canControl} onClick={(e) => { e.currentTarget.blur(); setPick({ ...pick, side }); }}
                className={`btn min-h-12 short:min-h-10 ${pick.side === side ? (side > 0 ? "btn-lime" : "btn-pink") : ""}`}>
                <span className="display text-2xl">{side > 0 ? "▲ Long" : "▼ Short"}</span>
                <kbd className="text-xs font-normal max-xl:hidden">{side > 0 ? "E" : "Q"}</kbd>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="mt-2.5 border-t border-rail pt-2.5 text-xs text-mute short:mt-1.5 short:pt-1.5">
        {p.capsule === null ? "Nothing under the claw yet. Put it over a capsule." : <>Starting grip <b className="text-base text-jacket">{(p.aim / 100).toFixed(0)}%</b>. Drop, and {SYMBOLS[pick.asset]} going {pick.side > 0 ? "up" : "down"} lifts it to 100%.</>}
      </p>
    </section>
  );
}

/** A prize hanging from the claw. Its grip is the program's own number, one oracle price at a time. */
function Hanging({ game }: { game: Game }) {
  const l = game.lift!, waiting = l.status === LIFT.WAIT, ppm = waiting ? 0 : l.side * movePpm(l.entry, l.price);
  const left = Math.max(0, Math.ceil(l.openedAt + LIFT.MAX_SECS - game.now));
  return (
    <section aria-label="Lift" className="panel px-3 py-3 short:py-2 lg:px-4 lg:py-4">
      <div className="flex items-center gap-2">
        <span className={`stamp stamp-in text-xl ${l.side > 0 ? "up" : "down"}`}>{l.side > 0 ? "▲ Long" : "▼ Short"} {SYMBOLS[l.asset]}</span>
        <span className="ml-auto text-right leading-tight"><span className="text-xs text-mute">Entry</span><br /><b>{waiting ? "next price" : px(l.entry)}</b></span>
      </div>
      <div className={`mt-1 flex items-center gap-3 ${tone(ppm)}`}>
        <PriceLine asset={l.asset} entry={waiting ? undefined : l.entry} className="h-9 min-w-0 flex-1 short:h-6 lg:h-20" />
        <p className="display text-right text-3xl whitespace-nowrap short:text-2xl lg:text-2xl xl:text-3xl"><span aria-hidden className="text-base">{arrow(ppm)}</span> {signed(ppm / 1e4, 3)}%</p>
      </div>
      <div className="mt-2.5 border-t border-rail pt-2.5 short:mt-1.5 short:pt-1.5">
        <GripGauge aim={l.start / 100} grip={l.grip / 100} />
        <p className="mt-2 text-xs text-mute" aria-live="polite">
          {l.status === LIFT.OUT || l.status === LIFT.LANDED ? (l.grip === LIFT.FULL ? "100%. The prize is yours, landing it now." : "Out of time. The VRF rolls against the grip you have left.")
            : waiting ? "The trade starts at a price nobody has seen yet." : `At 100% you win it, at 0% it drops. Every second moves count for more. ${left} s at most.`}
        </p>
      </div>
    </section>
  );
}
