// The parts of programs/claw-street/src/{math,market}.rs the browser needs to predict and re-check a drop.
export const GRID = 1000, CHUTE_X = 900, CHUTE_Z = 900, CHUTE_KEEP_OUT = 90;
export const BPS = 10_000;
export const HELD = 1, SLIP = 2, MISS = 3;

export function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = n, y = x / 2n + (x & 1n);
  while (y < x) { x = y; y = (x + n / x) / 2n; }
  return x;
}
export function distance(ax: number, az: number, bx: number, bz: number): number {
  const dx = BigInt(Math.abs(ax - bx)), dz = BigInt(Math.abs(az - bz));
  return Number(isqrt(dx * dx + dz * dz));
}
export function alignErrBps(dist: number, radius: number): number {
  if (radius === 0) return BPS;
  return Math.min(BPS, Math.floor((dist * BPS) / radius));
}
export function gripBps(alignErr: number, gripMax: number, gripMin: number): number {
  const e = Math.min(alignErr, BPS);
  const span = Math.max(0, gripMax - gripMin);
  return gripMax - Math.floor((span * e) / BPS);
}
export function outcome(alignErr: number, grip: number, roll: number): number {
  if (alignErr >= BPS) return MISS;
  return roll < grip ? HELD : SLIP;
}
export type Geo = { x: number; z: number; radius: number; active: boolean };
export function nearest(g: Geo[], x: number, z: number): [number, number] | null {
  let best: [number, number] | null = null;
  g.forEach((c, i) => {
    if (!c.active) return;
    const d = distance(x, z, c.x, c.z);
    if (!best || d < best[1]) best = [i, d];
  });
  return best;
}
// ───── Market: prices are USD x 1e8, values are micro-USD ─────
export const DECIMALS = [6, 9, 8, 8];
export const BOOST_BPS_PER_PPM = 3, MAX_BOOST_BPS = 1_500, GRIP_FLOOR_BPS = 500, GRIP_CEIL_BPS = 9_500;
export const TRADE_SPREAD_BPS = 50n;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const movePpm = (entry: bigint, now: bigint) => (entry === 0n ? 0 : Number(((now - entry) * 1_000_000n) / entry));
export const boostBps = (side: number, ppm: number) => clamp(side * ppm * BOOST_BPS_PER_PPM, -MAX_BOOST_BPS, MAX_BOOST_BPS);
export const boostedGrip = (base: number, boost: number) => clamp(base + boost, GRIP_FLOOR_BPS, GRIP_CEIL_BPS);
export const unitsToUsd = (m: number, units: bigint, price: bigint) => (units * price) / (100n * 10n ** BigInt(DECIMALS[m]));
export const usdToUnits = (m: number, usd: bigint, price: bigint) => (price === 0n ? 0n : (usd * 100n * 10n ** BigInt(DECIMALS[m])) / price);
export const afterSpread = (usd: bigint) => (usd * (10_000n - TRADE_SPREAD_BPS)) / 10_000n;
export const quoteTrade = (from: number, to: number, amount: bigint, pFrom: bigint, pTo: bigint) =>
  usdToUnits(to, afterSpread(unitsToUsd(from, amount, pFrom)), pTo);

/** Did the market call change the result? 1: it won the grab, -1: it cost the grab, 0: same either way. */
export const callVerdict = (roll: number, aim: number, grip: number) => Number(roll < grip) - Number(roll < aim);
