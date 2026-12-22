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
      className={`relative size-28 shrink-0 touch-none rounded-full border-2 bg-pit select-none ${disabled ? "border-rail opacity-60" : "border-brass"}`}
      onPointerDown={(e) => { if (disabled) return; pointer.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0" aria-hidden>
        {[0, 90, 180, 270].map((a) => <path key={a} d="M50 7l6 8H44z" fill="var(--color-mute)" transform={`rotate(${a} 50 50)`} />)}
      </svg>
      <div className="pointer-events-none absolute inset-0 m-auto size-12 rounded-full"
        style={{ transform: `translate(${knob.x * 26}px, ${-knob.z * 26}px)`, background: disabled ? "var(--color-rail)" : "var(--color-jacket)", boxShadow: "inset 0 -5px 0 rgba(0,0,0,.22), 0 4px 8px rgba(0,0,0,.45)" }} />
    </div>
  );
}
