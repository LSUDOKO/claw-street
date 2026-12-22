import { alignErrBps, gripBps, nearest, BPS } from "./math";
import type { Cabinet } from "./chain";

/** What the program would grab, and the grip aim alone gives, if the claw dropped right now. */
export function predict(cab: Cabinet, claw: { x: number; z: number }, range: { max: number; min: number }): { capsule: number | null; aim: number } {
  const n = nearest(cab.capsules, claw.x, claw.z);
  const err = n ? alignErrBps(n[1], cab.capsules[n[0]].radius) : BPS;
  return !n || err >= BPS ? { capsule: null, aim: 0 } : { capsule: n[0], aim: gripBps(err, range.max, range.min) };
}
