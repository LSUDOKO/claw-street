"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";

// Frame-swap sprite: every frame stays mounted (no flicker), one shows at a time. `seq` is [frame, ms].
function Frames({ srcs, seq, motion }: { srcs: string[]; seq: [number, number][]; motion: string }) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setK((k + 1) % seq.length), seq[k][1]);
    return () => clearTimeout(t);
  }, [k, seq]);
  return (
    <div className={`relative ${motion}`}>
      {srcs.map((src, i) => <img key={src} src={src} alt="" className={`w-full drop-shadow-[0_8px_10px_rgba(0,0,0,.6)] ${i ? "absolute inset-x-0 bottom-0" : "relative"}`} style={{ opacity: i === seq[k][0] ? 1 : 0 }} />)}
    </div>
  );
}
const SLIME: [number, number][] = [[0, 2600], [1, 900]], BAT: [number, number][] = [[0, 60000]];
const HOST: [number, number][] = [[0, 2200], [1, 140], [0, 1600], [2, 1400], [0, 900], [1, 140]];

/** The crew on one ground line, with two prizes between them. */
export default function Crew({ className = "" }: { className?: string }) {
  const at = "absolute bottom-2";
  return (
    <div aria-hidden className={`relative ${className}`}>
      <div className="absolute top-1/2 left-1/2 aspect-square h-[150%] -translate-1/2"><div className="rays size-full" /></div>
      <div className={`${at} left-[1%] w-[26%]`}><i className="contact" /><Frames motion="squish" srcs={["/art/crew_slime.webp", "/art/crew_slime2.webp"]} seq={SLIME} /></div>
      <div className={`${at} left-[27.500%] w-[45%]`}><i className="contact" /><Frames motion="hop" srcs={["/art/mascot_base.webp", "/art/mascot_blink.webp", "/art/mascot_wave.webp"]} seq={HOST} /></div>
      <div className={`${at} right-[1%] w-[26%]`}><i className="contact" /><Frames motion="hover-bat" srcs={["/art/crew_bat2.webp"]} seq={BAT} /></div>
      <img src="/art/btc.webp" alt="" className="float absolute bottom-0 left-[21%] w-[15%] drop-shadow-[0_6px_6px_rgba(0,0,0,.6)]" />
      <img src="/art/sol.webp" alt="" className="float absolute right-[21%] bottom-0 w-[15%] drop-shadow-[0_6px_6px_rgba(0,0,0,.6)]" style={{ animationDelay: "-1.4s" }} />
    </div>
  );
}
