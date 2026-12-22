const STEPS = [
  ["Call the market", "Go long or short on SOL, BTC or ETH. The live oracle price locks as your entry.", "/art/btc.webp"],
  ["Work the claw", "Steer over a capsule while your call moves the grip up or down.", "/art/emblem.webp"],
  ["Drop", "Random roll under your grip? You hold it. The prize is a live position: trade it or cash out.", "/art/trophy.webp"],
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
