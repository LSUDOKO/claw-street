"use client";
import { useEffect, useRef, useState } from "react";
import { type Cabinet, cabinetPda, decodeCabinet, erPublic } from "./chain";

/** How long the claw takes to reach the floor. A result that lands sooner waits for it. */
export const DROP_MS = 950;

/**
 * The live cabinet: websocket plus a 2 s poll. The program restocks the machine in the same transaction that
 * settles a drop, so `onResult` gets the state from just before it, and the new state is shown right after.
 */
export function useCabinet(onResult: (before: Cabinet, after: Cabinet) => void, droppedAt: React.RefObject<number>) {
  const [cab, setCab] = useState<Cabinet | null>(null);
  const [offline, setOffline] = useState(false);
  const handler = useRef(onResult);
  handler.current = onResult;

  useEffect(() => {
    let alive = true, holding = false;
    let shown: Cabinet | null = null, latest: Cabinet | null = null;
    const show = () => { shown = latest; setCab(latest); };
    const apply = (data: Buffer) => {
      if (!alive) return;
      latest = decodeCabinet(data);
      setOffline(false);
      if (holding) return;
      const settled = shown && latest.last.ts > 0 && latest.last.round !== shown.last.round;
      if (!shown || !settled) return show();
      holding = true;
      const before = shown;
      setTimeout(() => {
        holding = false;
        if (!alive || !latest) return;
        handler.current(before, latest);
        show();
      }, Math.max(0, droppedAt.current + DROP_MS - performance.now()));
    };
    const poll = async () => {
      try { const a = await erPublic.getAccountInfo(cabinetPda); if (a) apply(a.data); else if (alive) setOffline(true); } catch { if (alive) setOffline(true); }
    };
    void poll();
    const id = erPublic.onAccountChange(cabinetPda, (a) => apply(a.data), { commitment: "confirmed" });
    const t = setInterval(poll, 2000);
    return () => { alive = false; clearInterval(t); void erPublic.removeAccountChangeListener(id); };
  }, [droppedAt]);

  return { cab, offline };
}
