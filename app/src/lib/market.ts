"use client";
// Live oracle prices, read straight from the rollup (websocket, with a poll as backup). Kept outside React
// and published four times a second, so a fast feed never re-renders the whole screen.
import { useSyncExternalStore } from "react";
import { FEEDS, decodeFeed, erPublic } from "./chain";

/** USD x 1e8 as an integer; `move` is the direction of the last change. */
export type Quote = { price: bigint; ts: number; move: -1 | 0 | 1 };
export type Context = { change24h: number; week: number[] } | null;
export type Market = { quotes: (Quote | null)[]; context: Context[]; live: boolean };
export type Tick = { t: number; p: number };

const CASH: Quote = { price: 100_000_000n, ts: 0, move: 0 };
const HISTORY_MS = 90_000;
const EMPTY: Market = { quotes: [CASH, null, null, null], context: [null, null, null, null], live: false };

let snap = EMPTY;
const quotes = [...EMPTY.quotes];
let context = [...EMPTY.context];
const ticks: Tick[][] = [[], [], [], []];
const heard = [0, 0, 0, 0];
let offset = 0;
const subs = new Set<() => void>();
let started = false;

function push(asset: number, account: Parameters<typeof decodeFeed>[0]) {
  const f = decodeFeed(account);
  if (!f) return;
  heard[asset] = Date.now();
  // Only correct a device clock that is clearly wrong; publish times are whole seconds.
  const skew = f.ts - Date.now() / 1000;
  offset = Math.abs(skew) > 4 ? skew : 0;
  const prev = quotes[asset];
  if (prev && prev.price === f.price) { prev.ts = f.ts; return; }
  quotes[asset] = { ...f, move: !prev ? 0 : f.price > prev.price ? 1 : -1 };
}

async function loadContext() {
  try {
    const r = await fetch("/api/market");
    const rows = r.ok ? await r.json() : null;
    if (!Array.isArray(rows)) return;
    context = [null, ...["solana", "bitcoin", "ethereum"].map((id) => {
      const x = rows.find((k) => k?.id === id);
      if (typeof x?.price_change_percentage_24h !== "number") return null;
      const week = Array.isArray(x.sparkline_in_7d?.price) ? x.sparkline_in_7d.price.filter((v: unknown) => typeof v === "number") : [];
      return { change24h: x.price_change_percentage_24h, week };
    })];
  } catch { /* 24h context is optional */ }
}

function start() {
  if (started) return;
  started = true;
  FEEDS.forEach((k, i) => erPublic.onAccountChange(k, (a) => push(i + 1, a), { commitment: "confirmed" }));
  const poll = async () => {
    if (heard.slice(1).every((t) => Date.now() - t < 1500)) return;
    try { (await erPublic.getMultipleAccountsInfo(FEEDS)).forEach((a, i) => push(i + 1, a)); } catch { /* next poll */ }
  };
  void poll(); setInterval(poll, 1000);
  void loadContext(); setInterval(loadContext, 60_000);
  setInterval(() => {
    const t = Date.now();
    for (let a = 1; a < 4; a++) {
      const q = quotes[a];
      if (!q) continue;
      ticks[a].push({ t, p: Number(q.price) / 1e8 });
      while (ticks[a].length && ticks[a][0].t < t - HISTORY_MS) ticks[a].shift();
    }
    snap = { quotes: [...quotes], context, live: heard.slice(1).every((h) => t - h < 5000) };
    subs.forEach((f) => f());
  }, 250);
}

export const market = () => snap;
export const history = (asset: number) => ticks[asset];
/** Chain time in seconds. */
export const chainNow = () => Date.now() / 1000 + offset;
export function useMarket(): Market {
  return useSyncExternalStore((f) => { start(); subs.add(f); return () => subs.delete(f); }, market, () => EMPTY);
}
/** Change over the last `secs` of live ticks, in ppm. */
export function recentPpm(asset: number, secs = 60): number {
  const h = ticks[asset];
  if (h.length < 2) return 0;
  const from = h.find((x) => x.t >= Date.now() - secs * 1000) ?? h[0];
  return Math.round(((h[h.length - 1].p - from.p) / from.p) * 1e6);
}
