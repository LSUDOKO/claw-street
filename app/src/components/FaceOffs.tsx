"use client";
// Face-offs: two players, opposite sides, one play each. The oracle picks the winner, with no aim and no dice.
import { useState } from "react";
import type { Game } from "@/lib/useGame";
import { FACE, type FaceOff, SYMBOLS, short } from "@/lib/chain";
import { px, signed, tone } from "@/lib/format";
import { movePpm } from "@/lib/math";
import { useMarket } from "@/lib/market";

const dir = (side: number) => (side > 0 ? "▲ Long" : "▼ Short");

export default function FaceOffs({ game }: { game: Game }) {
  const { faces, busy, now } = game;
  const me = game.player.me;
  const [asset, setAsset] = useState(1);
  if (!faces) return null;
  const mine = faces.find((f) => f.status !== FACE.DONE && (f.a === me || f.b === me));
  const offers = faces.filter((f) => f.status === FACE.OPEN && f.a !== me && now < f.at + FACE.OPEN_SECS);
  const others = faces.filter((f) => f !== mine && (f.status === FACE.LIVE || f.status === FACE.MATCHED));
  const broke = (game.player.profile?.credits ?? 0) < 1;
  return (
    <section aria-label="Face-off" className="panel flex flex-col gap-2 px-3 py-3">
      <h3 className="display title-stroke text-xl leading-none">Face-off</h3>
      {mine ? <Duel f={mine} me={me} now={now} /> : (
        <p className="text-xs text-mute">Pick a side for {FACE.SECS} seconds and stake one play. The price decides, and the winner takes both plays to the claw.</p>
      )}
      {mine?.status === FACE.OPEN && <button className="btn" disabled={!!busy} onClick={() => void game.cancelFace(mine.id)}>Withdraw and keep my play</button>}
      {!mine && offers.map((f) => (
        <button key={f.id} className="btn justify-between" disabled={!!busy || broke} onClick={() => void game.joinFace(f)}>
          <span className="text-left text-xs">{short(f.a)} is {dir(f.side)} {SYMBOLS[f.asset]}</span>
          <b className={f.side > 0 ? "down" : "up"}>Go {f.side > 0 ? "short" : "long"}</b>
        </button>
      ))}
      {!mine && (
        <>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Asset">
            {[1, 2, 3].map((a) => <button key={a} role="radio" aria-checked={asset === a} className="btn !min-h-10" onClick={() => setAsset(a)}>{SYMBOLS[a]}</button>)}
          </div>
          {[false, true].map((house) => (
            <div key={String(house)} className="grid grid-cols-[1fr_auto_auto] items-center gap-1.5">
              <span className="text-xs leading-tight">{house ? "Against the house" : "Against a player"}<span className="block text-mute">{house ? "starts now; you win if it moves over 0.01% your way" : `waits up to ${FACE.OPEN_SECS / 60} min for a rival`}</span></span>
              {[1, -1].map((side) => <button key={side} className="btn !min-h-10 !px-3" disabled={!!busy || broke} aria-label={`${side > 0 ? "Long" : "Short"} ${SYMBOLS[asset]} against ${house ? "the house" : "a player"}`} onClick={() => void game.openFace(asset, side, house)}><span className={side > 0 ? "up" : "down"}>{dir(side)}</span></button>)}
            </div>
          ))}
          {broke && <p className="text-xs text-mute">You need one credit to play.</p>}
        </>
      )}
      {others.map((f) => <Duel key={f.id} f={f} me={me} now={now} />)}
    </section>
  );
}

/** Tug of war: the marker sits on the side the price currently favours. */
function Duel({ f, me, now }: { f: FaceOff; me: string | null; now: number }) {
  const { quotes } = useMarket();
  const q = quotes[f.asset];
  const live = f.status === FACE.LIVE;
  const priced = live && !!q;
  const ppm = live && q ? movePpm(f.entry, q.price) : 0;
  const name = (k: string, house: boolean) => (house ? "House" : k === me ? "You" : short(k));
  const [long, short_] = f.side > 0 ? [name(f.a, false), f.status === FACE.OPEN ? "?" : name(f.b, f.house)] : [f.status === FACE.OPEN ? "?" : name(f.b, f.house), name(f.a, false)];
  const left = Math.max(0, live ? f.at + FACE.SECS - now : f.at + (f.status === FACE.OPEN ? FACE.OPEN_SECS : FACE.DELAY) - now);
  return (
    <div className="rounded-xl bg-pit/60 px-3 py-2">
      <p className="flex items-baseline justify-between text-xs font-bold"><span className="up">▲ {long}</span><span className={`display text-lg ${tone(ppm)}`}>{priced ? `${signed(ppm / 1e4, 3)}%` : SYMBOLS[f.asset]}</span><span className="down">{short_} ▼</span></p>
      <div className="relative my-1.5 h-3 rounded-full bg-steel2" aria-hidden>
        <i className="absolute inset-y-0 left-1/2 w-0.5 bg-chalk/60" />
        {(priced || !live) && <i className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-ink bg-jacket transition-[left] duration-300" style={{ left: `${50 - Math.max(-46, Math.min(46, ppm / 12))}%` }} />}
      </div>
      <p className="flex justify-between text-xs text-mute"><span>{live ? `${SYMBOLS[f.asset]} from ${px(f.entry)}${priced ? "" : ", waiting for the live price"}` : f.status === FACE.OPEN ? "Waiting for a rival" : "Both in. The next price starts it"}</span><b>{Math.ceil(left)} s</b></p>
    </div>
  );
}
