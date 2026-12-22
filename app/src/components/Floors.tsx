"use client";
// The three live cabinets. A floor is a link, so moving to another one reloads the app on that machine.
import { useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { FLOOR, FLOORS, NO_TURN, decodeCabinet, erPublic } from "@/lib/chain";

/** Floors with someone at the claw right now, read from the rollup every 4 s. */
export function useBusyFloors() {
  const [busy, setBusy] = useState<Record<number, boolean>>({});
  useEffect(() => {
    let alive = true;
    const read = async () => {
      try {
        const rows = await erPublic.getMultipleAccountsInfo(FLOORS.map((f) => new PublicKey(f.dev.cabinet)));
        if (alive) setBusy(Object.fromEntries(FLOORS.map((f, i) => [f.id, !!rows[i] && decodeCabinet(rows[i]!.data).turnOwner !== NO_TURN])));
      } catch { /* keep the last answer */ }
    };
    void read();
    const t = setInterval(read, 4000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return busy;
}

export default function Floors({ locked, className = "" }: { locked?: boolean; className?: string }) {
  const busy = useBusyFloors();
  return (
    <nav aria-label="Floors" className={`flex ${className}`}>
      {FLOORS.map((f) => {
        const here = f.id === FLOOR.id;
        const label = <><span className="font-bold">{f.name}</span><span className={`block text-[11px] leading-none ${here ? "" : busy[f.id] ? "text-jacket" : "up"}`}>{here ? "you are here" : busy[f.id] ? "in play" : "free"}</span></>;
        const box = `flex min-h-11 flex-1 flex-col items-center justify-center px-3 text-xs whitespace-nowrap ${here ? "bg-jacket text-ink" : locked ? "opacity-45" : "hover:bg-steel2"}`;
        return here || locked ? <span key={f.id} aria-current={here ? "page" : undefined} className={box}><span className="text-center">{label}</span></span>
          : <a key={f.id} href={f.id === 1 ? "/" : `/?floor=${f.id}`} className={box}><span className="text-center">{label}</span></a>;
      })}
    </nav>
  );
}
