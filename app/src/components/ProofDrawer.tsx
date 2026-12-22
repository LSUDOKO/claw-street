"use client";
import { useCallback, useEffect, useState } from "react";
import type { Game } from "@/lib/useGame";
import { FEEDS, PROGRAM_ID, SYMBOLS, arenaPda, cabinetPda, darkPda, erPublic, explorerAddr, explorerTx, liftPda, short, vaultPda } from "@/lib/chain";
import { BPS, HELD, gripBps, movePpm, outcome } from "@/lib/math";
import { px, signed } from "@/lib/format";

/** Everything the page claims, with the evidence next to it. */
export default function ProofDrawer({ game }: { game: Game }) {
  const { cab, proof, range, latency } = game;
  const [sealed, setSealed] = useState("Checking the sealed prizes…");
  const round = cab?.last.round;
  const [busy, setBusy] = useState(false);
  const trySealed = useCallback(() => {
    setBusy(true);
    // Ask the rollup for the sealed prize account with no credentials. It should refuse.
    // The same request must be able to read the public cabinet, or an empty answer would prove nothing.
    Promise.all([erPublic.getAccountInfo(darkPda), erPublic.getAccountInfo(cabinetPda)])
      .then(([a, open]) => setSealed(a ? "Warning: the sealed prize account is readable right now." : open ? `Checked at ${new Date().toLocaleTimeString()}: a public request read all ${open.data.length.toLocaleString("en")} bytes of the cabinet and got nothing for the sealed prizes.` : "Couldn't reach the rollup to check the sealed prizes."))
      .catch(() => setSealed("Couldn't reach the rollup to check the sealed prizes."))
      .finally(() => setBusy(false));
  }, []);
  useEffect(trySealed, [trySealed, round]);

  const L = cab?.last;
  let check = null;
  if (L && L.ts > 0) {
    // Recompute the drop from its on-chain inputs with the same integer math as the program.
    // A lift ends at 0% or 100% unless it ran out of time; `docs/AUDIT.md` replays its price steps one by one.
    const ppm = L.call.asset ? movePpm(L.call.entry, L.exit) : 0, touched = L.alignErrBps < BPS;
    const aim = touched && range ? gripBps(L.alignErrBps, range.max, range.min) : L.gripBps - L.boostBps;
    const ok = outcome(L.alignErrBps, L.gripBps, L.rollBps) === L.outcome && ppm === L.movePpm && (!touched || aim + L.boostBps === L.gripBps);
    check = (
      <div className="border-b border-rail pb-3">
        <h3 className="font-bold">Last drop, round {L.round}</h3>
        <p className="text-mute">
          {touched ? `Aim ${(aim / 100).toFixed(1)}, market ${signed(L.boostBps / 100, 1)}, grip ${(L.gripBps / 100).toFixed(1)}. ${L.gripBps > 0 && L.gripBps < BPS ? `Rolled ${(L.rollBps / 100).toFixed(1)}: ` : "No dice: "}${L.outcome === HELD ? "held" : "slipped"}.` : "No capsule under the claw: missed."}
          {L.call.asset > 0 && ` ${SYMBOLS[L.call.asset]} went from ${px(L.call.entry)} to ${px(L.exit)}.`}
        </p>
        <p className={!ok ? "down" : range ? "up" : "text-mute"}>{ok && !range ? "Partly checked: still loading this cabinet's aim range from Solana." : ok ? "✓ Recomputed in your browser and it matches the chain." : "✕ The recomputed result does not match the chain."}</p>
      </div>
    );
  }
  const links: [string, string][] = [["Program", PROGRAM_ID.toBase58()], ["Cabinet", cabinetPda.toBase58()], ["Lift", liftPda.toBase58()], ["Face-offs", arenaPda.toBase58()], ["Prize vault", vaultPda.toBase58()], ["SOL price feed", FEEDS[0].toBase58()]];
  return (
    <section aria-label="Proof" className="space-y-3 px-3 py-3">
      <div className="border-b border-rail pb-3">
        <h3 className="font-bold">Your transactions this visit {latency && <span className="font-normal text-mute">moves average {latency} ms</span>}</h3>
        {proof.length ? (
          <ul className="scroll mt-1 max-h-52">
            {proof.map((p) => (
              <li key={p.sig} className="flex gap-2 py-1">
                <a className="min-w-0 flex-1 truncate underline decoration-rail underline-offset-2 hover:decoration-chalk" href={explorerTx(p.sig, p.er)} target="_blank" rel="noreferrer">{p.label}</a>
                <span className="text-xs text-mute">{p.er ? "rollup" : "Solana"}{p.ms ? ` ${p.ms} ms` : ""}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-mute">Every action you take is a real transaction and appears here.</p>}
      </div>
      {check}
      <div className="border-b border-rail pb-3">
        <h3 className="font-bold">Sealed prizes</h3>
        <p className="text-mute" aria-live="polite">{sealed} Drops themselves are public. Only opening a sealed capsule is hidden until it is won.</p>
        <button type="button" className="mt-2 min-h-11 rounded border border-rail px-3 font-bold hover:border-chalk disabled:opacity-60" onClick={trySealed} disabled={busy}>{busy ? "Asking the rollup…" : "Try to read the sealed prizes"}</button>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {links.map(([label, a]) => <li key={a}><span className="text-mute">{label}</span> <a className="underline" href={explorerAddr(a)} target="_blank" rel="noreferrer">{short(a)}</a></li>)}
      </ul>
    </section>
  );
}
