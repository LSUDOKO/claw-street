// Face-offs with real devnet + MagicBlock TEE transactions: two players, the house, and what the program refuses.
// Writes docs/FACEOFFS.md.   CABINET_ID=2 npx tsx tests/faceoff.ts
import fs from "fs";
import { Keypair } from "@solana/web3.js";
import { CABINET_ID, ROOT, arenaPda, erPublic, explorer, idl, loadKeypair, loadState, program, pushTicks, sleep } from "../scripts/lib/common.ts";
import { Player } from "../scripts/lib/client.ts";

const st = loadState();
const A = new Player(loadKeypair("keys/playerA.json"), st), B = new Player(loadKeypair("keys/playerB.json"), st);
const rows: { name: string; ok: boolean; detail: string; sig?: string }[] = [];
const rec = (name: string, ok: boolean, detail = "", sig?: string) => { rows.push({ name, ok, detail, sig }); console.log(ok ? "PASS" : "FAIL", name, detail); };
async function rejects(name: string, want: string, f: () => Promise<any>) {
  const code = idl.errors.find((e: any) => e.name === want).code;
  try { rec(name, false, `expected ${want}, but it succeeded`, (await f()).sig); }
  catch (e: any) { const m = String(e?.message) + JSON.stringify(e?.logs ?? ""); const hit = m.includes(want) || m.includes(`0x${code.toString(16)}`) || m.includes(`"Custom":${code}`); rec(name, hit, hit ? `rejected with ${want}` : m.slice(0, 200)); }
}
const spectator = program(erPublic, Keypair.generate());
const arena = async () => spectator.account.arena.fetch(arenaPda());
const slot = async (id: number) => (await arena()).slots.find((s: any) => s.id === id);
const credits = async (p: Player) => (await p.profileEr()).credits as number;
/** Nothing here ticks: the rollup's own scheduler has to move the face-off. */
async function done(id: number) {
  for (let i = 0; i < 80; i++) { const s = await slot(id); if (s.status === 4) return s; await sleep(500); }
  throw new Error("the scheduler never finished the face-off");
}
const ppm = (s: any) => `${(Number(s.entry) / 1e8).toFixed(4)} to ${(Number(s.exit) / 1e8).toFixed(4)}, ${s.movePpm} ppm`;

for (const p of [A, B]) {
  await p.connect();
  if (await p.isDelegated()) await p.cashOut();
  await p.ensureProfile();
  if ((await p.usdcBalance()) < 4_000_000n) await p.faucet();
  await p.buyCredits(4);
  await p.registerSession();
  await p.delegate();
}
const a0 = await credits(A), b0 = await credits(B);

const open = await A.openFace(1, 1);
let id = (await arena()).slots.find((s: any) => s.status === 1 && s.a.equals(A.wallet.publicKey)).id;
rec("Opening a face-off stakes one play", (await credits(A)) === a0 - 1, `${a0} to ${a0 - 1}`, open.sig);
await rejects("A player cannot join their own face-off", "FaceOffBusy", () => A.joinFace(id));
await rejects("A player cannot hold two face-offs at once", "FaceOffBusy", () => A.openFace(2, 1));
await rejects("A rival cannot cancel somebody else's offer", "FaceOffGone", () => B.cancelFace(id));
const cancel = await A.cancelFace(id);
rec("Cancelling an offer returns the play at once", (await credits(A)) === a0, "", cancel.sig);
await rejects("A cancelled offer cannot be joined", "FaceOffGone", () => B.joinFace(id));

await A.openFace(1, 1);
id = (await arena()).slots.find((s: any) => s.status === 1 && s.a.equals(A.wallet.publicKey)).id;
const join = await B.joinFace(id);
const matched = await slot(id);
rec("The entry price is unknown when the rival joins", matched.status === 2 && Number(matched.entry) === 0, "status matched, entry 0", join.sig);
await rejects("A matched face-off cannot be cancelled", "FaceOffGone", () => A.cancelFace(id));
await rejects("A running face-off pays nothing", "NothingToClaim", () => A.claimFace());
const pushed = await pushTicks(() => B.tickFaces(), 3000);
rec("A player's own ticks never bring a price into a face-off", pushed.landed > 3 && pushed.counted === 0, `${pushed.landed} ticks landed, ${pushed.counted} counted`, pushed.last);
let live = await slot(id);
for (let i = 0; i < 20 && live.status === 2; i++) { await sleep(400); live = await slot(id); }
rec("The scheduler recorded the entry after the delay", live.status === 3 && Number(live.at) >= Number(matched.at) + 2, `published ${Number(live.at) - Number(matched.at)} s after the match`);
let s = await done(id);
const up = Number(s.exit) > Number(s.entry), tie = Number(s.exit) === Number(s.entry);
rec("The oracle move alone picked the winner", tie ? s.outcome === 3 : s.outcome === (up ? 1 : 2), `${ppm(s)}, ${tie ? "tie" : up ? "the long won" : "the short won"}`);
const winner = s.outcome === 2 ? B : A, loser = winner === A ? B : A;
const pay = await winner.claimFace();
if (tie) await loser.claimFace();
const [a1, b1] = [await credits(A), await credits(B)];
rec("The winner holds both plays and none were created", a1 + b1 === a0 + b0 && (tie || Math.abs((a1 - a0) - (b1 - b0)) === 2), `A ${a0} to ${a1}, B ${b0} to ${b1}`, pay.sig);
await rejects("Winnings are paid once", "NothingToClaim", () => winner.claimFace());
await rejects("The loser cannot collect", "NothingToClaim", () => loser.claimFace());

const house = await A.openFace(1, 1, true);
id = (await arena()).slots.find((x: any) => [2, 3].includes(x.status) && x.house && x.a.equals(A.wallet.publicKey)).id;
s = await done(id);
rec("The house wins ties and moves of 100 ppm or less", s.outcome === (s.movePpm > 100 ? 1 : 2), ppm(s), house.sig);
if (s.outcome === 1) await A.claimFace();
rec("A face-off against the house pays two plays or none", (await credits(A)) === a1 - 1 + (s.outcome === 1 ? 2 : 0), `${a1} to ${await credits(A)}`);
for (const p of [A, B]) await p.cashOut();

const fails = rows.filter((r) => !r.ok).length;
fs.writeFileSync(`${ROOT}/docs/FACEOFFS.md`, ["# Face-off checks (devnet)", "",
  `Run ${new Date().toISOString()} with \`CABINET_ID=${CABINET_ID} npx tsx tests/faceoff.ts\` on arena \`${arenaPda().toBase58()}\`. ${rows.length - fails} passed, ${fails} failed.`,
  "The test never sends a tick. The rollup's scheduler recorded every entry and exit price below.", "", "| Check | Result | Detail | Tx |", "|---|---|---|---|",
  ...rows.map((r) => `| ${r.name} | ${r.ok ? "pass" : "FAIL"} | ${r.detail.replace(/\|/g, "/")} | ${r.sig ? `[${r.sig.slice(0, 8)}…](${explorer(r.sig, "er")})` : ""} |`), ""].join("\n"));
console.log(`\n${rows.length - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
