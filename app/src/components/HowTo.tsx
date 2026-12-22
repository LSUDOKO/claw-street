const STEPS = [
  ["Call the market", "Go long or short on SOL, BTC or ETH. The live oracle price locks as your entry."],
  ["Work the claw", "Steer over a capsule while your call moves the grip up or down."],
  ["Drop", "Random roll under your grip? You hold it. The prize is a live position: trade it or cash out."],
];

export default function HowTo() {
  return (
    <ol className="divide-y divide-rail border-y border-rail">
      {STEPS.map(([title, text], i) => (
        <li key={title} className="flex gap-3 py-2">
          <span aria-hidden className="display w-5 text-2xl text-brass">{i + 1}</span>
          <p className="leading-snug"><b>{title}.</b> <span className="text-mute">{text}</span></p>
        </li>
      ))}
    </ol>
  );
}
