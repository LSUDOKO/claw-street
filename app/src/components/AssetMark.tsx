// Coin marks, shared by the UI (SVG) and the capsules (canvas textures). 24 x 24 view box.
export const MARKS = [
  "M12 3v18M16.6 7.4C15.8 6 14.2 5.3 12 5.300c-2.7 0-4.5 1.3-4.5 3.3 0 4.6 9.3 2.2 9.3 6.9 0 2-1.9 3.3-4.8 3.3-2.5 0-4.3-.9-5.1-2.6",
  "M7 6h12l-3 3H4zM4 10.500h12l3 3H7zM7 15h12l-3 3H4z",
  "M6 5h2V2.500h2V5h1.500V2.500h2v2.600c2 .3 3.2 1.5 3.2 3.3 0 1.4-.7 2.5-1.9 3 1.7.5 2.7 1.7 2.7 3.4 0 2.3-1.5 3.8-4 4.100v2.600h-2V19H10v2.500H8V19H6v-2h2V7H6zm4.5 2v3.700h2.200c1.3 0 2-.7 2-1.900S14 7 12.7 7zm0 5.700V17h2.700c1.5 0 2.3-.8 2.3-2.200s-.8-2.1-2.3-2.100z",
  "M12 2l6.5 10L12 15.7 5.5 12zM12 17.400l6.5-3.900L12 22l-6.5-8.500z",
];
export const ASSET_COLORS = ["#ecdcae", "#b8a4ff", "#ff9a2e", "#e3ebf2"];

export default function AssetMark({ asset, size = 20 }: { asset: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <circle cx="12" cy="12" r="12" fill={ASSET_COLORS[asset]} />
      <g transform="translate(4.2 4.2) scale(.65)">
        {asset === 0 ? <path d={MARKS[0]} fill="none" stroke="#1b2320" strokeWidth="2.6" /> : <path d={MARKS[asset]} fill="#1b2320" fillRule="evenodd" />}
      </g>
    </svg>
  );
}
