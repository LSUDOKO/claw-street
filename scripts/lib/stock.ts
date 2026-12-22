// First stocking of the floor. Sealed contents are drawn with crypto randomness and go straight into the
// private dark pool; they are never logged or written to disk. Every later refill is drawn on chain from the VRF.
import { randomInt } from "crypto";

export const DARK_SLOTS = [7, 8, 9, 11];
export const OPEN_USD_MIN = 500_000, OPEN_USD_SPAN = 450_000;
/** [cumulative weight, micro-USD, tier] — mirrors DARK_TIERS in constants.rs. */
export const DARK_TIERS: [number, number, number][] = [[60, 350_000, 1], [90, 1_100_000, 2], [99, 3_000_000, 2], [100, 20_000_000, 3]];

export function darkTier(roll: number) {
  const t = DARK_TIERS.find(([cum]) => roll < cum)!;
  return { usd: t[1], tier: t[2] };
}
export type SlotSpec = { slot: number; asset: number; usd: number; tier: number };
export function specFor(slot: number, rand: (n: number) => number = randomInt): SlotSpec {
  const asset = 1 + rand(3);
  if (DARK_SLOTS.includes(slot)) return { slot, asset, ...darkTier(rand(100)) };
  return { slot, asset, usd: OPEN_USD_MIN + rand(OPEN_USD_SPAN), tier: 0 };
}
