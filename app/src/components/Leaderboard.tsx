"use client";
import { type Cabinet, SEALED, short } from "@/lib/chain";
import { ago, amountOf, signed, usd } from "@/lib/format";
import AssetMark from "./AssetMark";

/** The on-chain board, then the latest prizes to leave the machine. */
export default function Leaderboard({ cab, me, now }: { cab: Cabinet | null; me: string | null; now: number }) {
  const rows = [...(cab?.board ?? [])].sort((a, b) => Number(b.wonUsd - a.wonUsd)).slice(0, 8);
  const name = (p: string) => (p === me ? "You" : short(p));
  return (
    <section aria-label="Leaderboard" className="px-3 py-3">
      {rows.length ? (
        <table className="w-full">
          <thead className="text-left text-xs text-mute"><tr><th className="font-normal" colSpan={2}>Trader</th><th className="text-right font-normal">Best trade</th><th className="text-right font-normal">Won</th></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.player} className={`border-t border-rail ${r.player === me ? "text-jacket" : ""}`}>
                <td className="display w-7 py-2 text-xl text-brass">{/* eslint-disable-next-line @next/next/no-img-element */}
                  {i ? i + 1 : <img src="/art/trophy.webp" alt="1" className="h-6 w-auto" />}</td>
                <td><b>{name(r.player)}</b> <span className="text-xs whitespace-nowrap text-mute lg:max-xl:hidden">{r.wins} {r.wins === 1 ? "win" : "wins"}</span></td>
                <td className="text-right">{r.bestPpm ? `${signed(r.bestPpm / 1e4, 3)}%` : "none"}</td>
                <td className="text-right font-bold">{usd(r.wonUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="text-mute">No prizes won yet. The first grab takes the top spot.</p>}
      {!!cab?.recentWins.length && (
        <>
          <h3 className="mt-4 mb-1 text-xs text-mute">Latest prizes</h3>
          <ul>
            {cab.recentWins.slice(0, 6).map((w) => (
              <li key={`${w.ts}${w.player}`} className="flex items-center gap-2 border-t border-rail py-1.5">
                <AssetMark asset={w.mintIdx} size={18} />
                <span className="min-w-0 flex-1 truncate">{name(w.player)}: {amountOf(w.mintIdx, w.amount)}{w.kind === SEALED ? ", sealed" : ""}</span>
                <span className="text-xs text-mute">{ago(now - w.ts)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
