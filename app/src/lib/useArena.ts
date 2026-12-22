"use client";
import { useEffect, useRef, useState } from "react";
import { FACE, type FaceOff, arenaPda, decodeArena, erPublic } from "./chain";

/** Every face-off on this floor: websocket plus a 2 s poll. Null until this floor's arena has been read. `onDone` runs once per result. */
export function useArena(onDone: (f: FaceOff) => void) {
  const [faces, setFaces] = useState<FaceOff[] | null>(null);
  const handler = useRef(onDone);
  handler.current = onDone;
  useEffect(() => {
    let alive = true;
    let running: Set<number> | null = null;
    let seen = 0;
    const apply = (data: Buffer, slot: number) => {
      if (!alive || slot < seen) return; // a slow poll must not undo a newer update
      seen = slot;
      const next = decodeArena(data);
      // A withdrawn offer also ends, but its player already knows.
      for (const f of next) if (f.status === FACE.DONE && running?.has(f.id) && (f.outcome !== FACE.VOID || f.owedA + f.owedB > 0)) handler.current(f);
      running = new Set(next.filter((f) => f.status !== FACE.DONE).map((f) => f.id));
      setFaces(next);
    };
    const poll = async () => { try { const a = await erPublic.getAccountInfoAndContext(arenaPda); if (a.value) apply(a.value.data, a.context.slot); } catch { /* the next poll retries */ } };
    void poll();
    const id = erPublic.onAccountChange(arenaPda, (a, c) => apply(a.data, c.slot), { commitment: "confirmed" });
    const t = setInterval(poll, 2000);
    return () => { alive = false; clearInterval(t); void erPublic.removeAccountChangeListener(id); };
  }, []);
  return faces;
}
