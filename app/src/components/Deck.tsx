"use client";
// The control deck under the cabinet: stick, clock, drop.
import { useEffect } from "react";
import type { Game } from "@/lib/useGame";
import { FLOOR, LIFT, NO_TURN, SYMBOLS } from "@/lib/chain";
import { predict } from "@/lib/predict";
import Joystick from "./Joystick";

const TURN = FLOOR.secs;

export default function Deck({ game }: { game: Game }) {
  const { canControl, turnLeft, stage, cab, vec, latency, drop, lift, pick } = game;
  const p = stage === "turn" && cab && game.range ? predict(cab, game.claw, game.range) : null;
  useEffect(() => {
    if (!canControl) return;
    const f = (e: KeyboardEvent) => {
      // A focused button keeps its own Space key.
      if (e.code !== "Space" || e.repeat || document.activeElement instanceof HTMLButtonElement) return;
      e.preventDefault();
      void drop();
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }); // reads the latest handler on every render

  const live = !!cab && cab.turnOwner !== NO_TURN;
  const secs = Math.ceil(turnLeft);
  const grip = lift ? Math.round((lift.grip / LIFT.FULL) * 100) : null;
  const status = lift ? (game.myTurn ? "Your prize is hanging" : "A prize is hanging") : stage === "resolving" ? "Closing" : stage === "turn" ? "Your turn" : game.myTurn ? "Time is up" : live ? "Someone is playing" : "Claw is free";
  return (
    <section aria-label="Claw controls" className="panel flex items-center justify-between gap-3 px-2 py-1.5 sm:px-3 xl:gap-6 xl:px-6">
      <Joystick vec={vec} disabled={!canControl} />
      <div className="min-w-0 flex-1 text-center">
        <p className={stage === "turn" ? "display text-base whitespace-nowrap text-up lg:text-lg" : "text-mute"}>{status}</p>
        <p className={`display mt-1 text-5xl short:mt-0 short:text-4xl lg:text-6xl ${lift ? (lift.grip >= lift.start ? "text-up" : "text-down") : stage === "turn" && secs <= 6 ? "text-down" : stage === "turn" ? "text-jacket" : "opacity-45"}`} role="timer">{grip !== null ? `${grip}%` : stage === "resolving" ? "…" : live ? secs : TURN}</p>
        <div className="mx-auto mt-1 h-2.5 max-w-60 rounded-full border border-ink bg-pit"><div className="h-full rounded-full bg-brass" style={{ width: `${grip ?? (live ? Math.min(100, (turnLeft / TURN) * 100) : 0)}%` }} /></div>
        <p className="mt-1.5 text-xs text-mute max-lg:hidden">{latency ? `Moves confirm in ${latency} ms, no fees` : "Arrow keys or WASD to steer, Space to drop"}</p>
      </div>
      <button disabled={!canControl} onClick={() => void drop()}
className="btn-drop display m-3 grid size-26 shrink-0 place-items-center text-3xl short:m-2.5 short:size-20 short:text-2xl">
        <span>Drop{p && <span className="block font-sans text-sm font-extrabold tracking-normal short:text-xs" style={{ WebkitTextStroke: "3px var(--color-ink)" }}>{p.capsule === null ? "no prize" : <>{pick.side > 0 ? "▲" : "▼"} {SYMBOLS[pick.asset]} {(p.aim / 100).toFixed(0)}%</>}</span>}</span>
      </button>
    </section>
  );
}
