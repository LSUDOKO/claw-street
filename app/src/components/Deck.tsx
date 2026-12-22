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
    <section aria-label="Claw controls" className="panel flex items-center justify-between gap-3 px-3 py-2 lg:gap-6 lg:px-6">
      <Joystick vec={vec} disabled={!canControl} />
      <div className="min-w-0 flex-1 text-center">
        <p className="text-mute">{status}</p>
        <p className={`display text-6xl ${stage === "turn" && secs <= 6 ? "text-down" : ""}`} role="timer">{live && stage !== "resolving" ? secs : "–"}</p>
        <div className="mx-auto mt-1 h-1.5 max-w-60 rounded-full bg-pit"><div className="h-full rounded-full bg-brass" style={{ width: `${live ? Math.min(100, (turnLeft / TURN) * 100) : 0}%` }} /></div>
        <p className="mt-1.5 text-xs text-mute max-lg:hidden">{latency ? `Moves confirm in ${latency} ms, no fees` : "Arrow keys or WASD to steer, Space to drop"}</p>
      </div>
      <button disabled={!canControl} onClick={() => void drop()}
        className="display grid size-28 shrink-0 place-items-center rounded-full border-4 border-brass bg-jacket text-3xl text-ink shadow-[inset_0_-8px_0_rgba(0,0,0,.18)] active:shadow-none disabled:border-rail disabled:bg-steel2 disabled:text-mute disabled:shadow-none">
        Drop
      </button>
    </section>
  );
}
