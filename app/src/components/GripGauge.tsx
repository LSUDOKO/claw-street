import { arrow, signed, tone } from "@/lib/format";
import { BPS } from "@/lib/math";

/** Aim plus market equals grip. A lift ends at either end of this bar. With `roll`, it shows why a rolled drop held or slipped. */
export default function GripGauge({ aim, grip, roll }: { aim: number; grip: number; roll?: number }) {
  const pc = (v: number) => `${(v / BPS) * 100}%`, market = grip - aim;
  return (
    <div>
      <div className="flex items-end justify-between gap-2 leading-none">
        <Part label="Aim" value={`${(aim / 100).toFixed(0)}%`} />
        <span className="pb-0.5 text-mute">+</span>
        <Part label="Market" value={<span className={tone(market)}><span aria-hidden className="text-[10px]">{arrow(market)}</span> {signed(market / 100, 1)}</span>} />
        <span className="pb-0.5 text-mute">=</span>
        <Part label="Grip" value={`${(grip / 100).toFixed(1)}%`} big />
      </div>
      <div className="relative mt-1.5 h-4 overflow-visible rounded-full bg-pit ring-2 ring-ink" role="meter" aria-label="Grip" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(grip / 100)}>
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-jacket transition-[width] duration-300" style={{ width: pc(Math.min(aim, grip)) }} />
        {market !== 0 && <div className={`absolute inset-y-0 transition-all duration-300 ${market > 0 ? "hatch-up" : "hatch-down"}`} style={{ left: pc(Math.min(aim, grip)), width: pc(Math.abs(market)) }} />}
        {roll !== undefined && (
          <div className="absolute -inset-y-1.5 w-[3px] -translate-x-1/2 bg-chalk ring-2 ring-ink" style={{ left: pc(roll) }}>
            <span className={`absolute top-full mt-0.5 text-xs font-bold whitespace-nowrap ${roll > 9000 ? "right-0" : roll < 1000 ? "left-0" : "left-1/2 -translate-x-1/2"}`}>roll {(roll / 100).toFixed(1)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

const Part = ({ label, value, big }: { label: string; value: React.ReactNode; big?: boolean }) => (
  <div className="short:flex short:items-baseline short:gap-1.5"><p className="text-xs text-mute">{label}</p><p className={`display mt-1 ${big ? "text-3xl short:text-2xl" : "text-2xl short:text-lg"}`}>{value}</p></div>
);
