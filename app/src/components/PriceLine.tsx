"use client";
import { history, useMarket } from "@/lib/market";
import { px } from "@/lib/format";

/** The last 90 seconds of live oracle prices, with the call's entry drawn across. Inherits its colour. */
export default function PriceLine({ asset, entry, className }: { asset: number; entry?: bigint; className?: string }) {
  useMarket();
  const h = history(asset);
  if (h.length < 2) return <div className={className} />;
  const e = entry ? Number(entry) / 1e8 : null;
  const ps = h.map((x) => x.p).concat(e ?? []);
  const lo = Math.min(...ps), hi = Math.max(...ps), pad = Math.max((hi - lo) * 0.12, hi * 1e-6);
  const y = (p: number) => 40 - ((p - lo + pad) / (hi - lo + 2 * pad)) * 40;
  const t1 = h[h.length - 1].t, t0 = Math.min(h[0].t, t1 - 20_000);
  const x = (t: number) => ((t - t0) / (t1 - t0)) * 100;
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={className} role="img" aria-label={`Live price ${px(BigInt(Math.round(h[h.length - 1].p * 1e8)))}`}>
      {e !== null && <line x1="0" x2="100" y1={y(e)} y2={y(e)} stroke="currentColor" strokeDasharray="4 3" strokeWidth="1" opacity="0.7" vectorEffect="non-scaling-stroke" />}
      <polyline points={h.map((k) => `${x(k.t)},${y(k.p)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
