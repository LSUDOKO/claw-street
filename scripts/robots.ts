// Our own robots play one floor for a while, to measure the Lift on real oracle prices: random market, random side, random aim.
//   CABINET_ID=1 MINUTES=20 PLAYERS=3 npx tsx scripts/robots.ts
// They send only what a player sends. The rollup's scheduler has to feed every price and settle every loss.
// Nothing is recorded here: `npm run audit -- --scan` reads the games back from the chain.
import { CABINET_ID, base, loadKeypair, loadOrCreateKeypair, loadState, sleep } from "./lib/common.ts";
import { Player, fund } from "./lib/client.ts";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";

const N = Number(process.env.PLAYERS ?? 3), end = Date.now() + Number(process.env.MINUTES ?? 20) * 60_000, st = loadState();
const bank = loadKeypair(process.env.BANK ?? "keys/playerA.json");
const pick = (n: number) => Math.floor(Math.random() * n);
const tally = { won: 0, lost: 0, rolled: 0, expected: 0, errors: 0 };

async function robot(i: number) {
  const kp = loadOrCreateKeypair(`keys/robot${CABINET_ID}${i}.json`), p = new Player(kp, st);
  if ((await base.getBalance(kp.publicKey)) < 0.012 * LAMPORTS_PER_SOL) await fund(bank, kp.publicKey, 0.02);
  await p.connect();
  if (await p.isDelegated()) await p.cashOut();
  await p.ensureProfile();
  await p.faucet().catch(() => {}); // once an hour
  await p.buyCredits(Math.min(20, Number(await p.usdcBalance()) / (CABINET_ID === 3 ? 600_000 : 1_000_000) | 0));
  await p.registerSession(7200);
  await p.delegate();
  while (Date.now() < end && (await p.profileEr()).credits > 0) {
    try {
      await p.joinQueue();
      let cab = await p.cabinet();
      while (!cab.turnOwner.equals(kp.publicKey)) { await sleep(400); cab = await p.cabinet(); }
      const open = cab.capsules.filter((k: any) => k.active), t = open[pick(open.length)], off = pick(Math.floor(t.radius * 0.8)), turn = Math.random() * 2 * Math.PI;
      const clamp = (v: number) => Math.max(0, Math.min(1000, Math.round(v)));
      await p.moveTo(clamp(t.x + off * Math.cos(turn)), clamp(t.z + off * Math.sin(turn)), { x: cab.clawX, z: cab.clawZ });
      const { last, lift } = await p.playLift(1 + pick(3), Math.random() < 0.5 ? 1 : -1);
      last.outcome === 1 ? tally.won++ : tally.lost++;
      if (last.rollBps) tally.rolled++;
      tally.expected += lift.start / 1e6;
      console.log(`floor ${CABINET_ID} round ${last.round}: ${lift.start / 1e4}% to ${lift.grip / 1e4}% in ${lift.steps} prices, ${last.outcome === 1 ? "held" : "dropped"}`);
    } catch (e: any) { tally.errors++; console.log(`robot ${i}:`, String(e.message).slice(0, 160)); await sleep(2000); }
  }
  for (let k = 0; k < 40 && (await p.cabinet()).turnOwner.equals(kp.publicKey); k++) await sleep(1000);
  await p.cashOut();
}
// One after another, so a real visitor never waits behind more than one robot.
for (let i = 0; i < N && Date.now() < end; i++) await robot(i).catch((e) => console.log(`robot ${i} stopped:`, String(e.message).slice(0, 200)));
console.log(`floor ${CABINET_ID}:`, JSON.stringify(tally));
process.exit(0);
