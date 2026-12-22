import { alignErrBps, boostBps, boostedGrip, gripBps, movePpm, nearest, BPS } from "./math";
import type { Cabinet } from "./chain";
import type { Quote } from "./market";

export type Prediction = { capsule: number | null; aim: number; ppm: number; boost: number; grip: number };
/** The grip the program would compute if the claw dropped right now: same integer math, live prices. */
export function predict(cab: Cabinet, claw: { x: number; z: number }, range: { max: number; min: number }, quotes: (Quote | null)[]): Prediction {
  const { asset, side, entry } = cab.call;
  const now = asset ? quotes[asset]?.price : undefined;
  const ppm = now ? movePpm(entry, now) : 0;
  const boost = boostBps(side, ppm);
  const n = nearest(cab.capsules, claw.x, claw.z);
  const err = n ? alignErrBps(n[1], cab.capsules[n[0]].radius) : BPS;
  if (!n || err >= BPS) return { capsule: null, aim: 0, ppm, boost, grip: 0 };
  const aim = gripBps(err, range.max, range.min);
  return { capsule: n[0], aim, ppm, boost, grip: boostedGrip(aim, boost) };
}
