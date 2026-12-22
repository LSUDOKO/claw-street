const STEPS = [
  ["Work the claw", "Steer over a capsule. The better your aim, the stronger your starting grip.", "/art/emblem.webp"],
  ["Trade and drop", "Go long or short on SOL, BTC or ETH. The claw closes and your trade opens.", "/art/btc.webp"],
  ["The price lifts it", "Right, and the grip climbs to 100%: it's yours. Wrong, and it falls to 0%. No dice.", "/art/trophy.webp"],
];

export default function HowTo() {
  return (
    <ol className="space-y-2.5">
      {STEPS.map(([title, text, art]) => (
        <li key={title} className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={art} alt="" width={46} height={46} className="size-11.5 shrink-0 object-contain drop-shadow-[0_4px_4px_rgba(0,0,0,.5)]" />
          <p className="leading-snug"><b>{title}.</b> <span className="text-mute">{text}</span></p>
        </li>
      ))}
    </ol>
  );
}
