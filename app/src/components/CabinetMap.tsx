"use client";
// Top-down plan of the cabinet, for browsers without WebGL. Far side is up, like the claw stick.
import type { Cabinet } from "@/lib/chain";
import { SEALED } from "@/lib/chain";
import { CHUTE_KEEP_OUT, CHUTE_X, CHUTE_Z, GRID, unitsToUsd } from "@/lib/math";
import { usd } from "@/lib/format";
import { useMarket } from "@/lib/market";
import { ASSET_COLORS } from "./AssetMark";

export default function CabinetMap({ cabinet, claw }: { cabinet: Cabinet | null; claw: { x: number; z: number } }) {
  const { quotes } = useMarket();
  const y = (z: number) => GRID - z;
  return (
    <svg viewBox={`-20 -20 ${GRID + 40} ${GRID + 40}`} className="h-full w-full" role="img" aria-label="Cabinet from above">
      <rect width={GRID} height={GRID} fill="var(--color-steel)" stroke="var(--color-brass)" strokeWidth="8" />
      <circle cx={CHUTE_X} cy={y(CHUTE_Z)} r={CHUTE_KEEP_OUT} fill="var(--color-pit)" stroke="var(--color-brass)" strokeWidth="4" />
      {cabinet?.capsules.filter((c) => c.active).map((c) => {
        const sealed = c.kind === SEALED, q = quotes[c.mintIdx];
        return (
          <g key={c.id}>
            <circle cx={c.x} cy={y(c.z)} r={c.radius} fill={sealed ? "#3a0f63" : ASSET_COLORS[c.mintIdx]} stroke={sealed ? "var(--color-brass)" : "none"} strokeWidth="6" />
            <text x={c.x} y={y(c.z) - c.radius - 8} textAnchor="middle" fontSize="30" fontWeight="700" fill="var(--color-chalk)">{sealed ? "Sealed" : q ? usd(unitsToUsd(c.mintIdx, c.amount, q.price)) : ""}</text>
          </g>
        );
      })}
      <circle cx={claw.x} cy={y(claw.z)} r="50" fill="none" stroke="var(--color-jacket)" strokeWidth="8" />
    </svg>
  );
}
