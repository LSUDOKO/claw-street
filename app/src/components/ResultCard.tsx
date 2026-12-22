"use client";
import type { Game, Outcome } from "@/lib/useGame";
import { SEALED, SYMBOLS, explorerTx } from "@/lib/chain";
import { amountOf, signed, tone, usd } from "@/lib/format";
import { BPS, HELD, MISS, SLIP, gripBps } from "@/lib/math";
import AssetMark from "./AssetMark";
import GripGauge from "./GripGauge";

const STAMP: Record<number, string> = { [HELD]: "Held", [SLIP]: "Slipped", [MISS]: "Missed" };

/** The filled ticket: what the claw did and exactly why. */
export default function ResultCard({ game, result }: { game: Game; result: Outcome }) {
  const L = result.last, held = L.outcome === HELD, { call } = L;
  const pnl = call.side * L.movePpm;
  const tx = game.proof.find((p) => /^(Lift:|Drop claw)/.test(p.label));
  const aim = game.range ? gripBps(L.alignErrBps, game.range.max, game.range.min) : L.gripBps - L.boostBps;
  const lifted = call.asset > 0, rolled = L.outcome !== MISS && L.gripBps > 0 && L.gripBps < BPS;
  return (
    <>
    {held && <div className="coin-rain" aria-hidden>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 7.3 + 2) % 100}%`, animationDelay: `${(i % 7) * 0.2}s` }} />)}</div>}
    <section aria-label="Result" aria-live="polite" className="panel relative px-4 pt-4 pb-4">
      <div className="flex items-center justify-between gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={held ? "/art/mascot_win.webp" : "/art/mascot_sad.webp"} alt="" className="stamp-in -my-2 w-18 shrink-0 drop-shadow-[0_8px_10px_rgba(0,0,0,.6)] lg:w-22" />
        <span className={`stamp stamp-in text-2xl max-lg:text-3xl ${held ? "up" : "down"}`}>{STAMP[L.outcome]}</span>
        {call.asset > 0 && (
          <span className="text-right text-xs leading-tight text-mute">
            {call.side > 0 ? "▲ Long" : "▼ Short"} {SYMBOLS[call.asset]}<br /><b className={`text-base ${tone(pnl)}`}>{signed(pnl / 1e4, 3)}%</b>
          </span>
        )}
      </div>
      {held ? (
        <p className="mt-3 flex items-center gap-2 text-base font-bold">
          <AssetMark asset={L.mintIdx} size={52} />
          <span className="leading-tight">{amountOf(L.mintIdx, L.amount)}<br /><span className="font-normal text-mute">{usd(L.usd)} at the grab{L.kind === SEALED ? ", from a sealed capsule" : ""}</span></span>
        </p>
      ) : (
        <p className="mt-3">{L.outcome === SLIP ? lifted && !rolled ? "The price went against you and the claw let go. The capsule slid to a new spot, so line it up again." : "The claw touched it but lost the grip. The capsule slid to a new spot, so line it up again." : "The claw closed on air. Line the ring up with a capsule before you drop."}</p>
      )}
      {L.outcome !== MISS && (
        <div className="mt-3 border-t border-rail pt-3 pb-5">
          <GripGauge aim={aim} grip={L.gripBps} roll={rolled ? L.rollBps : undefined} />
        </div>
      )}
      <p className="mt-3 border-t border-rail pt-2 text-xs text-mute">
        {rolled ? `${lifted ? "Time ran out with the prize still hanging. " : ""}Rolled ${(L.rollBps / 100).toFixed(1)}, needed under ${(L.gripBps / 100).toFixed(1)}. The roll came from MagicBlock VRF, not from us. `
          : lifted ? `No dice. ${SYMBOLS[call.asset]} alone took your grip from ${(aim / 100).toFixed(0)}% to ${L.gripBps / 100}%. ${held !== pnl > 0 ? "The last moves counted for more than the first. " : ""}` : ""}
        {tx && <a className="font-bold underline" href={explorerTx(tx.sig, true)} target="_blank" rel="noreferrer">See the drop on Explorer</a>}
      </p>
    </section>
    </>
  );
}
