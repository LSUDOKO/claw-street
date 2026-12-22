import { DECIMALS } from "./math";
import { MINT_KEYS } from "./chain";

export const usd = (micro: bigint | number, dp = 2) =>
  (Number(micro) / 1e6).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: dp, maximumFractionDigits: dp });
/** Oracle price (USD x 1e8). */
export const px = (price: bigint) => (Number(price) / 1e8).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Sign and arrow, so direction never depends on colour alone. */
export const arrow = (n: number) => (n > 0 ? "▲" : n < 0 ? "▼" : "■");
export const signed = (n: number, dp: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(dp)}`;
export const tone = (n: number) => (n > 0 ? "up" : n < 0 ? "down" : "flat");
const DP = [2, 5, 7, 6];
export const units = (asset: number, amount: bigint) => (Number(amount) / 10 ** DECIMALS[asset]).toLocaleString("en-US", { maximumFractionDigits: DP[asset] });
export const amountOf = (asset: number, amount: bigint) => `${units(asset, amount)} ${MINT_KEYS[asset]}`;
export const ago = (s: number) => (s < 60 ? `${Math.max(1, Math.round(s))}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago`);
