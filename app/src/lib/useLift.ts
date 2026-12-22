"use client";
import { useEffect, useState } from "react";
import { type Lift, decodeLift, erPublic, liftPda } from "./chain";

/** The lift on this floor: websocket plus a 1 s poll. */
export function useLift() {
  const [lift, setLift] = useState<Lift | null>(null);
  useEffect(() => {
    let alive = true, seen = 0;
    const apply = (data: Buffer, slot: number) => {
      if (!alive || slot < seen) return; // a slow poll must not undo a newer update
      seen = slot;
      setLift(decodeLift(data));
    };
    const poll = async () => { try { const a = await erPublic.getAccountInfoAndContext(liftPda); if (a.value) apply(a.value.data, a.context.slot); } catch { /* the next poll retries */ } };
    void poll();
    const id = erPublic.onAccountChange(liftPda, (a, c) => apply(a.data, c.slot), { commitment: "confirmed" });
    const t = setInterval(poll, 1000);
    return () => { alive = false; clearInterval(t); void erPublic.removeAccountChangeListener(id); };
  }, []);
  return lift;
}
