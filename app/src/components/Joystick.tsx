"use client";
// Thumb stick. Writes a [-1, 1] vector into `vec` (x = right, z = away). Arrow keys and WASD do the same.
import { useEffect, useRef, useState } from "react";

const KEYS: Record<string, [number, number]> = {
  ArrowRight: [1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1],
};
const REST = { x: 0, z: 0 };

export default function Joystick({ vec, disabled }: { vec: React.RefObject<{ x: number; z: number }>; disabled: boolean }) {
  const pad = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const [knob, setKnob] = useState(REST);

  useEffect(() => {
    vec.current = REST;
    setKnob(REST);
    if (disabled) { pointer.current = null; return; }
    const held = new Set<string>();
    const apply = () => {
      if (pointer.current !== null) return;
      let x = 0, z = 0;
      held.forEach((k) => { x += KEYS[k][0]; z += KEYS[k][1]; });
      const v = { x: Math.sign(x), z: Math.sign(z) };
      vec.current = v;
      setKnob(v);
    };
    const down = (e: KeyboardEvent) => {
      if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) { held.add(e.code); apply(); }
    };
    const up = (e: KeyboardEvent) => { if (held.delete(e.code)) apply(); };
    const blur = () => { held.clear(); apply(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [disabled, vec]);

  const move = (e: React.PointerEvent) => {
    if (pointer.current !== e.pointerId || !pad.current) return;
    const r = pad.current.getBoundingClientRect(), R = r.width * 0.36;
    let x = (e.clientX - r.left - r.width / 2) / R, z = -(e.clientY - r.top - r.height / 2) / R;
    const m = Math.max(1, Math.hypot(x, z));
    x /= m; z /= m;
    vec.current = { x, z };
    setKnob({ x, z });
  };
  const end = (e: React.PointerEvent) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    vec.current = REST;
    setKnob(REST);
  };

  return (
    <div
      ref={pad} role="application" aria-label="Claw stick. Drag it, or use the arrow keys or W A S D." aria-disabled={disabled}
      className={`relative m-2 size-28 short:size-20 shrink-0 touch-none rounded-full select-none ${disabled ? "opacity-60 grayscale" : ""}`}
      style={{ background: "radial-gradient(circle at 50% 45%, #2a0b48, #14041f 62%, #0a0213)", boxShadow: "0 0 0 5px var(--color-brass), 0 0 0 8px var(--color-ink), inset 0 6px 16px rgba(0,0,0,.7), 0 0 28px 6px rgba(255,207,58,.25)" }}
      onPointerDown={(e) => { if (disabled) return; pointer.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0" aria-hidden>
        {[0, 90, 180, 270].map((a) => <path key={a} d="M50 7l6 8H44z" fill="var(--color-brass)" transform={`rotate(${a} 50 50)`} />)}
      </svg>
      <div className="pointer-events-none absolute inset-0 m-auto size-12 rounded-full short:size-9"
        style={{ transform: `translate(${knob.x * 26}px, ${-knob.z * 26}px)`, background: "radial-gradient(circle at 35% 30%, #ffc2ec, #ff2fb2 40%, #8a0a5f)", boxShadow: "0 0 0 3px var(--color-ink), 0 5px 0 #4d0535, 0 9px 16px rgba(0,0,0,.55)" }} />
    </div>
  );
}
