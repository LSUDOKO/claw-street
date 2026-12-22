import { arrow, signed, tone } from "@/lib/format";
import { BPS, GRIP_CEIL_BPS, GRIP_FLOOR_BPS } from "@/lib/math";

/** Aim plus market equals grip. With `roll`, the same bar shows why the drop held or slipped. */
export default function GripGauge({ aim, boost, grip, roll }: { aim: number; boost: number; grip: number; roll?: number }) {
  const pc = (v: number) => `${(v / BPS) * 100}%`;
  const over = grip > 0;
  const solid = over ? Math.min(aim, grip) : 0;
  return (
    <div>
      <div className="flex items-end justify-between gap-2 leading-none">
        <Part label="Aim" value={over ? `${(aim / 100).toFixed(0)}%` : "0%"} />
        <span className="pb-0.5 text-mute">+</span>
        <Part label="Market" value={<span className={tone(boost)}><span aria-hidden className="text-[10px]">{arrow(boost)}</span> {signed(boost / 100, 1)}</span>} />
        <span className="pb-0.5 text-mute">=</span>
        <Part label="Grip" value={over ? `${(grip / 100).toFixed(1)}%` : "0%"} big />
      </div>
      <div className="relative mt-1.5 h-4 overflow-visible rounded-full bg-pit ring-2 ring-ink" role="meter" aria-label="Grip chance" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(grip / 100)}>
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-jacket transition-[width] duration-150" style={{ width: pc(solid) }} />
        {over && boost !== 0 && <div className={`absolute inset-y-0 transition-all duration-150 ${boost > 0 ? "hatch-up" : "hatch-down"}`} style={{ left: pc(Math.min(aim, grip)), width: pc(Math.abs(grip - aim)) }} />}
        {[GRIP_FLOOR_BPS, GRIP_CEIL_BPS].map((v) => <i key={v} aria-hidden className="absolute -bottom-1 h-1 w-px bg-chalk" style={{ left: pc(v) }} />)}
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
