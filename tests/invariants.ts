// Security invariants, checked with real devnet + MagicBlock TEE transactions. Every negative check sends
// a transaction that the program must reject with the named error. Writes docs/INVARIANTS.md.
//   npx tsx tests/invariants.ts
import fs from "fs";
import anchor from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey, SystemProgram } from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import nacl from "tweetnacl";
import { getAuthToken } from "@magicblock-labs/ephemeral-rollups-sdk";
import {
  ER_URL, FEEDS, ROOT, allFeeds, idl, base, erPublic, erConn, program, sendTx, sleep, loadKeypair, loadState, explorer,
  configPda, cabinetPda, darkPda, vaultPda, MAGIC_PROGRAM, MAGIC_CONTEXT, pushTicks,
} from "../scripts/lib/common.ts";
import { Player, MINT_KEYS } from "../scripts/lib/client.ts";

const st = loadState();
const A = new Player(loadKeypair("keys/playerA.json"), st);
const B = new Player(loadKeypair("keys/playerB.json"), st);
const attacker = Keypair.generate(); // never registered anywhere

type Row = { name: string; ok: boolean; detail: string; sig?: string };
const rows: Row[] = [];
const rec = (name: string, ok: boolean, detail = "", sig?: string) => {
  rows.push({ name, ok, detail, sig });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`);
};
const ANCHOR: Record<string, number> = { ConstraintHasOne: 2001, ConstraintSeeds: 2006, AccountOwnedByWrongProgram: 3007 };
const codeOf = (n: string) => ANCHOR[n] ?? idl.errors.find((e: any) => e.name === n)?.code;
async function rejects(name: string, want: string, f: () => Promise<any>) {
  try { const r = await f(); rec(name, false, `expected ${want}, but it succeeded`, r?.sig); }
  catch (e: any) {
    const m = String(e?.message ?? e) + JSON.stringify(e?.logs ?? e?.transactionLogs ?? "");
    const hit = m.includes(want) || m.includes(`0x${codeOf(want)?.toString(16)}`) || m.includes(`"Custom":${codeOf(want)}`);
    rec(name, hit, hit ? `rejected with ${want}` : m.replace(/\s+/g, " ").slice(0, 200));
  }
}

for (const p of [A, B]) {
  await p.connect();
  if (await p.isDelegated()) await p.cashOut();
  await p.ensureProfile();
  if ((await p.usdcBalance()) < 3_000_000n) await p.faucet();
  await p.buyCredits(p === A ? 3 : 1);
  await p.registerSession();
  await p.delegate();
}
const erX = await erConn(attacker), pX = program(erX, attacker);

// Idle cabinet first.
for (let i = 0; i < 30; i++) {
  const c = await A.cabinet();
  if (c.turnOwner.equals(PublicKey.default)) break;
  if (Date.now() / 1000 > Number(c.turnExpiresAt) + 1) await A.expireTurn(c.turnOwner).catch(() => {});
  await sleep(1000);
}
await A.joinQueue();

// ── Turn ownership and session keys ──
await rejects("Another player cannot move the claw during A's turn", "NotYourTurn", () => B.move(40, 0));
await rejects("Another player cannot close the claw during A's turn", "NotYourTurn", () => B.lift(1, 1));
await rejects("An unregistered key cannot act for A", "SessionKeyNotAllowed", async () =>
  sendTx(erX, [await pX.methods.moveClaw(40, 0, 1).accountsPartial({ signer: attacker.publicKey, profile: A.profile, cabinet: cabinetPda() }).instruction()], [attacker]));
await rejects("A session key cannot cash out", "ConstraintSeeds", async () =>
  sendTx(A.erS, [await A.pe.methods.cashOut().accountsPartial({ authority: A.session.publicKey, profile: A.profile, cabinet: cabinetPda(), magicProgram: MAGIC_PROGRAM, magicContext: MAGIC_CONTEXT }).instruction()], [A.session]));
await rejects("A turn cannot be expired early", "TurnNotExpired", () => B.expireTurn(A.wallet.publicKey));

await rejects("The player at the claw cannot take the turn's credit back", "InvalidParams", () => A.leaveQueue());
const before = (await B.profileEr()).credits;
await B.joinQueue();
const out = await B.leaveQueue();
rec("A waiting player can leave the line and keeps the credit", (await B.profileEr()).credits === before && !(await A.cabinet()).qLen, `${before} before and after`, out.sig);

// ── The Lift: aim at a capsule, then every way to cheat a trade ──
const c0 = await A.cabinet(), target = c0.capsules.filter((k: any) => k.active)[0];
await A.moveTo(target.x, target.z, { x: c0.clawX, z: c0.clawZ });
await rejects("A lift must use the pinned price feeds", "WrongFeed", () => A.lift(1, 1, A.session, { ...allFeeds, solFeed: FEEDS[2] }));
await rejects("A lift cannot use a look-alike account as a feed", "WrongFeed", () => A.lift(1, 1, A.session, { ...allFeeds, solFeed: cabinetPda() }));
await rejects("dUSDC cannot be traded in a lift", "InvalidParams", () => A.lift(0, 1));
await rejects("A lift needs a side", "InvalidParams", () => A.lift(1, 0 as 1));
await rejects("There is nothing to land before a lift", "NothingToLift", () => B.land(A.profile));
const lift = await A.lift(1, 1), hanging = await A.cabinet(), l0 = await A.liftState(), nonce = Number(hanging.vrfNonce);
rec("A lift starts at the grip that aim gives, with no price yet", l0.status === 1 && l0.start === l0.grip && Number(l0.entry) === 0, `grip ${l0.start / 1e4}%`, lift.sig);
await rejects("A second lift cannot start while a prize hangs", "VrfPending", () => A.lift(2, -1));
await rejects("The claw cannot move while a prize hangs", "VrfPending", () => A.move(40, 0));
await rejects("A prize still hanging cannot be landed", "NothingToLift", () => B.land(A.profile));
await rejects("A player cannot cancel a losing lift for a refund", "VrfPending", () => A.expireTurn(A.wallet.publicKey));

const pushed = await pushTicks(() => B.tickLift(), 4000);
rec("A player's own ticks never bring a price into a lift", pushed.landed > 3 && pushed.counted === 0, `${pushed.landed} ticks landed, ${pushed.counted} counted`, pushed.last);

// ── VRF and stocking ──
await rejects("Nobody but the VRF program can resolve a drop", "Unauthorized", async () =>
  sendTx(erX, [await pX.methods.vrfGripCallback(Array(32).fill(0), new anchor.BN(0)).accountsPartial({ vrfProgramIdentity: attacker.publicKey, config: configPda(), cabinet: cabinetPda(), profile: A.profile, dark: darkPda() }).instruction()], [attacker]));
await rejects("Nobody but the authority can stock the floor", "ConstraintHasOne", async () =>
  sendTx(erX, [await pX.methods.openFloor([{ slot: 0, asset: 1, usd: new anchor.BN(500_000), tier: 0 }]).accountsPartial({ authority: attacker.publicKey, config: configPda(), cabinet: cabinetPda(), dark: darkPda(), ...allFeeds }).instruction()], [attacker]));

// ── Trading ──
const pend = (await A.profileEr()).pending.map((x: any) => BigInt(x.toString()));
await rejects("A player cannot trade more than they hold", "NothingToTrade", () => A.trade(1, 0, pend[1] + 1n));
await rejects("B's key cannot trade A's winnings", "SessionKeyNotAllowed", async () =>
  sendTx(B.erS, [await program(B.erS, B.session).methods.trade(1, 0, new anchor.BN(1), new anchor.BN(1)).accountsPartial({ signer: B.session.publicKey, profile: A.profile, cabinet: cabinetPda(), fromFeed: FEEDS[1], toFeed: FEEDS[1] }).instruction()], [B.session]));

// ── The price decides ──
const l1 = await A.waitLift(nonce);
rec("The entry price was published at least 2 seconds after the grab", Number(l1.entryAt) === 0 || Number(l1.entryAt) - Number(l1.openedAt) >= 2, `${Number(l1.entryAt) - Number(l1.openedAt)} s`);
await rejects("A stranger's profile cannot take the prize", "NotYourTurn", () => B.land(B.profile));
if (l1.status === 3) await B.land(A.profile); // anyone may land it
const settled = await A.waitResult(Number(hanging.round));
rec("The price, not a player, settles the lift", l1.grip === 0 ? settled.last.outcome === 2 : l1.grip === 1e6 ? settled.last.outcome === 1 : settled.last.rollBps > 0 || settled.last.gripBps > 0, `grip ${l1.start / 1e4}% to ${l1.grip / 1e4}% in ${l1.steps} prices, outcome ${settled.last.outcome === 1 ? "held" : "dropped"}`);

// ── The drop is public, the dark pool is not ──
const d = lift;
let tx = null;
for (let i = 0; i < 10 && !tx; i++) { tx = await erPublic.getTransaction(d.sig, { maxSupportedTransactionVersion: 0, commitment: "confirmed" }).catch(() => null); if (!tx) await sleep(500); }
rec("The drop transaction is readable by anyone", !!tx?.meta?.logMessages?.length, tx ? `${tx.meta?.logMessages?.length} log lines without a token` : "not returned", d.sig);
const tok = async (kp: Keypair) => (await getAuthToken(ER_URL, kp.publicKey, async (m) => nacl.sign.detached(m, kp.secretKey))).token;
const admin = loadKeypair(process.env.AUTHORITY ?? "~/.config/solana/id.json");
for (const [who, conn] of [["no token", erPublic], ["a stranger", new Connection(`${ER_URL}?token=${await tok(attacker)}`)], ["the cabinet authority", new Connection(`${ER_URL}?token=${await tok(admin)}`)]] as const) {
  // The same connection must be able to read the public cabinet, or "nothing returned" would prove nothing.
  const [a, pub] = await Promise.all([conn.getAccountInfo(darkPda()), conn.getAccountInfo(cabinetPda())]);
  rec(`The dark pool is unreadable with ${who}`, a === null && !!pub, a ? `returned ${a.data.length} bytes` : `nothing returned, while the cabinet returns ${pub?.data.length} bytes`);
}

// ── Solvency, from public state: inventory covers everything won plus every open capsule ──
const cab = await A.cabinet();
for (let i = 0; i < 4; i++) {
  const open = cab.capsules.filter((c: any) => c.active && c.kind === 0 && c.mintIdx === i).reduce((s: bigint, c: any) => s + BigInt(c.amount.toString()), 0n);
  const inv = BigInt(cab.inventory[i].toString()), won = BigInt(cab.totalWon[i].toString());
  rec(`${MINT_KEYS[i]}: inventory covers winnings and open capsules`, inv >= won + open, `${inv} >= ${won} + ${open}`);
}
const cfg = await program(base, admin).account.cabinetConfig.fetch(configPda());
for (let i = 0; i < 4; i++) {
  const v = (await getAccount(base, new PublicKey(st.vaultAtas[MINT_KEYS[i]]))).amount + BigInt(cfg.totalClaimed[i].toString());
  rec(`${MINT_KEYS[i]}: recorded inventory never exceeds vault + claimed on L1`, BigInt(cab.inventory[i].toString()) <= v, `${cab.inventory[i]} <= ${v}`);
}

// ── Settlement ──
await rejects("A prize cannot be claimed while the profile is on the rollup", "AccountOwnedByWrongProgram", async () => {
  const p = await A.pg.methods.claimPrize(1).accountsPartial({
    authority: A.wallet.publicKey, profile: A.profile, config: configPda(), mint: A.mint(1), vault: vaultPda(), vaultAta: A.vaultAta(1),
    playerAta: getAssociatedTokenAddressSync(A.mint(1), A.wallet.publicKey), tokenProgram: TOKEN_PROGRAM_ID,
    associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID, systemProgram: SystemProgram.programId,
  }).instruction();
  return sendTx(base, [p], [A.wallet]);
});
for (const p of [A, B]) await p.cashOut();
rec("Both profiles returned to Solana", !(await A.isDelegated()) && !(await B.isDelegated()));

const fails = rows.filter((r) => !r.ok).length;
fs.writeFileSync(`${ROOT}/docs/INVARIANTS.md`, ["# Security invariants (devnet)", "",
  `Run ${new Date().toISOString()} with \`npx tsx tests/invariants.ts\` on cabinet \`${st.cabinet}\`. ${rows.length - fails} passed, ${fails} failed.`,
  "Each negative check submits a signed transaction and the program refuses it, in preflight or in execution.", "", "| Check | Result | Detail | Tx |", "|---|---|---|---|",
  ...rows.map((r) => `| ${r.name} | ${r.ok ? "pass" : "FAIL"} | ${r.detail.replace(/\|/g, "/")} | ${r.sig ? `[${r.sig.slice(0, 8)}…](${explorer(r.sig, "er")})` : ""} |`), ""].join("\n"));
console.log(`\n${rows.length - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
