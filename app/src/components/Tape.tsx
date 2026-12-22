"use client";
import { SYMBOLS } from "@/lib/chain";
import { arrow, px, signed, tone } from "@/lib/format";
import { useMarket, type Quote, type Context } from "@/lib/market";
import AssetMark from "./AssetMark";

function Print({ asset, q, c }: { asset: number; q: Quote | null; c: Context }) {
  const pts = c?.week.length ? c.week.filter((_, i, a) => i % Math.ceil(a.length / 40) === 0) : [];
  const lo = Math.min(...pts), hi = Math.max(...pts);
  return (
    <li className="flex min-w-0 flex-1 items-center justify-center gap-2 border-l border-rail px-2 max-sm:flex-auto max-sm:gap-1.5 max-sm:px-1 first:border-l-0 lg:flex-none lg:px-4">
      <span className="max-sm:hidden"><AssetMark asset={asset} size={18} /></span>
      <span className="font-bold text-mute max-sm:text-xs">{SYMBOLS[asset]}</span>
      <span key={q ? String(q.price) : "none"} className={`rounded-sm px-1 font-bold whitespace-nowrap max-sm:px-0 max-sm:text-xs ${q?.move ? (q.move > 0 ? "tick-up" : "tick-down") : ""}`}>
        {q ? px(q.price) : "…"} <span aria-hidden className={`text-[9px] ${tone(q?.move ?? 0)}`}>{arrow(q?.move ?? 0)}</span>
      </span>
      {c && <span className={`text-xs max-xl:hidden ${tone(c.change24h)}`}>{signed(c.change24h, 2)}% <span className="text-mute">24h</span></span>}
      {pts.length > 4 && (
        <svg viewBox="0 0 60 18" className="h-[18px] w-[60px] max-[1400px]:hidden" aria-label={`${SYMBOLS[asset]} last 7 days`} role="img">
          <polyline fill="none" stroke="var(--color-mute)" strokeWidth="1.3" points={pts.map((p, i) => `${(i / (pts.length - 1)) * 60},${17 - ((p - lo) / (hi - lo || 1)) * 16}`).join(" ")} />
        </svg>
      )}
    </li>
  );
}

export default function Tape() {
  const { quotes, context } = useMarket();
  return (
    <ul aria-label="Live oracle prices" className="flex min-w-0 flex-1 items-center lg:flex-none lg:rounded-full lg:border-2 lg:border-brass lg:bg-pit/90 lg:py-1.5 lg:shadow-[0_0_0_2px_var(--color-ink)]">
      {[1, 2, 3].map((a) => <Print key={a} asset={a} q={quotes[a]} c={context[a]} />)}
    </ul>
  );
}
