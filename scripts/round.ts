// Play real rounds on devnet, end to end: session, market call, aim, drop, trade, one-signature payout.
//   npx tsx scripts/round.ts                      # play until a grab (max 8 turns), then trade and settle
//   WALLET=keys/playerB.json TURNS=3 npx tsx scripts/round.ts
//   ALL=1 HOLD_MS=9000 npx tsx scripts/round.ts # play every turn, even after a grab
// Appends every signature to docs/ROUNDS.md.
import fs from "fs";
import path from "path";
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { ROOT, base, loadKeypair, loadState, explorer, readMarks, sleep } from "./lib/common.ts";
import { Player, MINT_KEYS, OUTCOME } from "./lib/client.ts";
import * as m from "./lib/math.ts";

const MAX = Number(process.env.TURNS ?? 8), HOLD = Number(process.env.HOLD_MS ?? 6000);
const st = loadState();
const me = new Player(loadKeypair(process.env.WALLET ?? "keys/playerA.json"), st);
await me.connect();
console.log("player", me.wallet.publicKey.toBase58());
if (await me.isDelegated()) { console.log("profile still on the rollup: cashing out first"); await me.cashOutAndSettle(); }
await me.ensureProfile();
await me.ensureAtas();
if ((await me.usdcBalance()) < BigInt(MAX) * 1_000_000n) await me.faucet().catch((e) => console.log("faucet:", String(e.message).slice(0, 90)));
await me.buyCredits(MAX);
await me.registerSession();
await me.delegate();

const lines: string[] = [];
let won = false;
for (let t = 1; t <= MAX && (process.env.ALL || !won); t++) {
  await me.joinQueue();
  let cab = await me.cabinet();
  while (!cab.turnOwner.equals(me.wallet.publicKey)) { await sleep(700); cab = await me.cabinet(); }
  const asset = 1 + (t % 3), side = t % 2 ? 1 : -1;
  const c = await me.call(asset, side as 1 | -1);
  const target = cab.capsules.filter((k: any) => k.active).sort((a: any, b: any) => Number(b.usd) - Number(a.usd))[0];
  await me.moveTo(target.x, target.z, { x: cab.clawX, z: cab.clawZ });
  await sleep(HOLD);
  const d = await me.drop();
  const { last: L, ms } = await me.waitResult(Number(cab.round));
  const held = L.outcome === 1, alone = m.outcome(L.alignErrBps, L.gripBps - L.boostBps, L.rollBps);
  won ||= held;
  const text = `${side > 0 ? "LONG" : "SHORT"} ${MINT_KEYS[asset].slice(1)} ${L.movePpm} ppm, boost ${L.boostBps} bps, grip ${L.gripBps}, roll ${L.rollBps}: **${OUTCOME[L.outcome]}**${held ? ` ${Number(L.amount) / 10 ** m.DECIMALS[L.mintIdx]} ${MINT_KEYS[L.mintIdx]} ($${(Number(L.usd) / 1e6).toFixed(2)})` : ""}, VRF result seen after ${ms} ms, without the call: ${OUTCOME[alone]}`;
  console.log(`round ${cab.round}: ${text}`);
  lines.push(`| ${cab.round} | ${text} | [call](${explorer(c.sig, "er")}) | [drop](${explorer(d.sig, "er")}) |`);
}
if (won) {
  const p = await me.profileEr();
  const from = [1, 2, 3].find((i) => !p.pending[i].isZero())!;
  const half = BigInt(p.pending[from].toString()) / 2n;
  const q = m.quote(from, 0, half, await readMarks(me.er));
  const r = await me.trade(from, 0, half, (q * 99n) / 100n);
  const after = await me.profileEr();
  console.log(`traded half of the ${MINT_KEYS[from]} for ${Number(after.pending[0]) / 1e6} dUSDC (quote ${Number(q) / 1e6})`, r.sig);
}
const pend = (await me.profileEr()).pending.map((x: any) => BigInt(x.toString()));
const bal = (i: number) => getAccount(base, getAssociatedTokenAddressSync(me.mint(i), me.wallet.publicKey)).then((a) => a.amount);
const before = await Promise.all([0, 1, 2, 3].map(bal));
await me.cashOutAndSettle();
let paid = false;
for (let i = 0; i < 25 && !paid; i++) {
  const now = await Promise.all([0, 1, 2, 3].map(bal));
  paid = now.every((v, k) => v - before[k] === pend[k]);
  if (!paid) await sleep(1000);
}
const [settle] = await base.getSignaturesForAddress(me.profile, { limit: 1 });
console.log(paid ? "PAID on L1 by the Magic Action:" : "NOT PAID by the action (claim_prize still works):", pend.map((v: bigint, i: number) => `${Number(v) / 10 ** m.DECIMALS[i]} ${MINT_KEYS[i]}`).join(", "), settle?.signature);

const file = path.join(ROOT, "docs", "ROUNDS.md");
fs.mkdirSync(path.dirname(file), { recursive: true });
if (!fs.existsSync(file)) fs.writeFileSync(file, "# Devnet rounds\n\nReal rounds written by `npx tsx scripts/round.ts`. Rollup links open the explorer against the MagicBlock TEE endpoint.\n");
fs.appendFileSync(file, `\n## ${new Date().toISOString()} · player \`${me.wallet.publicKey.toBase58()}\`\n\n| Round | Result | Market call | Drop |\n|---|---|---|---|\n${lines.join("\n")}\n\n${me.log.filter((l) => !/move_claw|call_market|drop_claw|join_queue/.test(l.step)).map((l) => `- ${l.step}: [${l.sig.slice(0, 12)}…](${explorer(l.sig, l.layer)})`).join("\n")}\n${settle ? `- L1 settlement${paid ? " with Magic Action payout" : ""}: [${settle.signature.slice(0, 12)}…](${explorer(settle.signature)})\n` : ""}`);
process.exit(paid && (won || MAX < 8) ? 0 : 1);
