"use client";
// The control deck under the cabinet: stick, clock, drop.
import { useEffect } from "react";
import type { Game } from "@/lib/useGame";
import { NO_TURN } from "@/lib/chain";
import Joystick from "./Joystick";

const TURN = 25;

export default function Deck({ game }: { game: Game }) {
  const { canControl, turnLeft, stage, cab, vec, latency, drop } = game;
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
  const status = stage === "resolving" ? "Rolling" : stage === "turn" ? "Your turn" : live ? "Someone is playing" : "Claw is free";
  return (
    <section aria-label="Claw controls" className="panel flex items-center justify-between gap-3 px-2 py-1.5 sm:px-3 xl:gap-6 xl:px-6">
      <Joystick vec={vec} disabled={!canControl} />
      <div className="min-w-0 flex-1 text-center">
        <p className={stage === "turn" ? "display text-base whitespace-nowrap text-up lg:text-lg" : "text-mute"}>{status}</p>
        <p className={`display mt-1 text-5xl short:mt-0 short:text-4xl lg:text-6xl ${stage === "turn" && secs <= 6 ? "text-down" : stage === "turn" ? "text-jacket" : "opacity-45"}`} role="timer">{stage === "resolving" ? "…" : live ? secs : TURN}</p>
        <div className="mx-auto mt-1 h-2.5 max-w-60 rounded-full border border-ink bg-pit"><div className="h-full rounded-full bg-brass" style={{ width: `${live ? Math.min(100, (turnLeft / TURN) * 100) : 0}%` }} /></div>
        <p className="mt-1.5 text-xs text-mute max-lg:hidden">{latency ? `Moves confirm in ${latency} ms, no fees` : "Arrow keys or WASD to steer, Space to drop"}</p>
      </div>
      <button disabled={!canControl} onClick={() => void drop()}
className="btn-drop display m-3 grid size-26 shrink-0 place-items-center text-3xl short:m-2.5 short:size-20 short:text-2xl">
        Drop
      </button>
    </section>
  );
}
