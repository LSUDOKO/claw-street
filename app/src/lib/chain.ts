// All on-chain plumbing for the app: connections, PDAs, instruction builders, TEE auth, sending.
import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import {
  ComputeBudgetProgram, Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, TransactionInstruction,
} from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { getAuthToken } from "@magicblock-labs/ephemeral-rollups-sdk";
import nacl from "tweetnacl";
import idlJson from "./idl.json";
import floor1 from "./devnet.json";
import floor2 from "./devnet.2.json";
import pit from "./devnet.3.json";

export const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "https://rpc.magicblock.app/devnet";
export const ER_URL = process.env.NEXT_PUBLIC_ER_URL ?? "https://devnet-tee.magicblock.app";
/** One program, three live cabinets. Each has its own rules, vault and queue. Prices and turn lengths mirror the on-chain configs. */
export const FLOORS = [
  { id: 1, name: "Floor 1", secs: 25, price: 1_000_000n, dev: floor1 },
  { id: 2, name: "Floor 2", secs: 25, price: 1_000_000n, dev: floor2 },
  { id: 3, name: "The Pit", secs: 60, price: 600_000n, dev: pit },
];
/** Chosen by ?floor=, so a floor can be shared as a link. */
export const FLOOR = FLOORS.find((f) => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("floor") === String(f.id)) ?? FLOORS[0];
const dev = FLOOR.dev;
/** Storage suffix: a session belongs to one floor's profile. */
export const floorKey = FLOOR.id === 1 ? "" : `.${FLOOR.id}`;
export const PROGRAM_ID = new PublicKey(dev.programId);
export const CABINET_ID = dev.cabinetId as number;
export const MINT_KEYS = ["dUSDC", "dSOL", "dBTC", "dETH"] as const;
/** Market symbol per asset index (0 is the cash leg). */
export const SYMBOLS = ["USD", "SOL", "BTC", "ETH"] as const;
export const MINTS = MINT_KEYS.map((k) => new PublicKey((dev.mints as Record<string, string>)[k]));
export const PLAY_PRICE = FLOOR.price;
/** MagicBlock pricing oracle accounts on the ER. FEEDS[i] prices asset i + 1. */
export const FEEDS = [
  new PublicKey("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu"),
  new PublicKey("71wtTRDY8Gxgw56bXFt2oc6qeAbTxzStdNiC425Z51sr"),
  new PublicKey("5vaYr1hpv8yrSpu8w3K95x22byYxUJCCNCSYJtqVWPvG"),
];
const ORACLE_PROGRAM = new PublicKey("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
const VRF_QUEUE = new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
const MAGIC_PROGRAM = new PublicKey("Magic11111111111111111111111111111111111111");
const MAGIC_CONTEXT = new PublicKey("MagicContext1111111111111111111111111111111");

export const base = new Connection(BASE_URL, "confirmed");
/** Unauthenticated TEE connection: public cabinet reads + websocket. */
export const erPublic = new Connection(ER_URL, { commitment: "confirmed", wsEndpoint: ER_URL.replace("https", "wss") });

const s = (x: string) => Buffer.from(x);
const pda = (seeds: Buffer[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];
export const configPda = pda([s("config"), Buffer.from([CABINET_ID])]);
export const cabinetPda = pda([s("cabinet"), Buffer.from([CABINET_ID])]);
export const darkPda = pda([s("darkpool"), Buffer.from([CABINET_ID])]);
export const vaultPda = pda([s("vault"), Buffer.from([CABINET_ID])]);
export const arenaPda = pda([s("arena"), Buffer.from([CABINET_ID])]);
export const liftPda = pda([s("lift"), Buffer.from([CABINET_ID])]);
export const faucetPda = pda([s("faucet")]);
export const playerPda = (w: PublicKey) => pda([s("player"), Buffer.from([CABINET_ID]), w.toBuffer()]);

// Read-only program handle for building instructions and decoding accounts (never signs).
const dummy = { publicKey: PublicKey.default, signTransaction: async <T,>(t: T) => t, signAllTransactions: async <T,>(t: T[]) => t };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const program = new Program(idlJson as any, new AnchorProvider(base, dummy, { commitment: "confirmed" }));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const M = program.methods as any;

/** Anything that can sign: a browser wallet (adapter) or a local keypair (burner / session key). */
export interface AppSigner {
  publicKey: PublicKey;
  signTransaction(tx: Transaction): Promise<Transaction>;
  signAllTransactions(txs: Transaction[]): Promise<Transaction[]>;
  signMessage(msg: Uint8Array): Promise<Uint8Array>;
}
export function keypairSigner(kp: Keypair): AppSigner {
  return {
    publicKey: kp.publicKey,
    signTransaction: async (tx) => { tx.partialSign(kp); return tx; },
    signAllTransactions: async (txs) => { txs.forEach((t) => t.partialSign(kp)); return txs; },
    signMessage: async (m) => nacl.sign.detached(m, kp.secretKey),
  };
}

// ───── TEE auth: one token per signer, cached for the tab ─────
const erConns = new Map<string, Connection>();
export async function erFor(signer: AppSigner): Promise<Connection> {
  const k = signer.publicKey.toBase58();
  const hit = erConns.get(k);
  if (hit) return hit;
  const { token } = await getAuthToken(ER_URL, signer.publicKey, (m: Uint8Array) => signer.signMessage(m));
  const url = `${ER_URL}?token=${token}`;
  const c = new Connection(url, { commitment: "confirmed", wsEndpoint: url.replace("https", "wss") });
  erConns.set(k, c);
  return c;
}

export type Sent = { sig: string; ms: number };
type Blockhash = { blockhash: string; lastValidBlockHeight: number };
const recent = new WeakMap<Connection, { at: number; bh: Promise<Blockhash> }>();
/** Moves go out every 120 ms: share one blockhash request per second instead of paying a round trip each. */
function blockhash(conn: Connection): Promise<Blockhash> {
  const hit = recent.get(conn);
  if (hit && Date.now() - hit.at < 1000) return hit.bh;
  const bh = conn.getLatestBlockhash("confirmed");
  recent.set(conn, { at: Date.now(), bh });
  bh.catch(() => recent.delete(conn));
  return bh;
}
async function build(conn: Connection, ixs: TransactionInstruction[], payer: PublicKey, cu?: number) {
  const tx = new Transaction();
  if (cu) tx.add(ComputeBudgetProgram.setComputeUnitLimit({ units: cu }));
  tx.add(...ixs);
  tx.feePayer = payer;
  const bh = await blockhash(conn);
  tx.recentBlockhash = bh.blockhash;
  return { tx, bh };
}
/** Devnet drops transactions, so keep sending the same signed bytes until they land or the blockhash expires. */
async function landOnL1(raw: Buffer, sig: string, bh: Blockhash) {
  for (let i = 1; ; i++) {
    await new Promise((ok) => setTimeout(ok, 1000));
    const st = await base.getSignatureStatus(sig).catch(() => null);
    if (st?.value?.err) return st.value.err;
    if (st?.value && st.value.confirmationStatus !== "processed") return null;
    if (i % 2 === 0) void base.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => {});
    if (i % 5 === 0 && (await base.getBlockHeight("confirmed").catch(() => 0)) > bh.lastValidBlockHeight) throw new Error("Solana devnet dropped that transaction. Nothing was charged; try again.");
  }
}
async function sendAndConfirm(conn: Connection, tx: Transaction, bh: Blockhash, t0: number): Promise<Sent> {
  const raw = tx.serialize();
  const sig = await conn.sendRawTransaction(raw, { skipPreflight: false, preflightCommitment: "confirmed" });
  // The rollup answers a send only after the transaction has run, and throws if it failed. Waiting again would add up to a second.
  const err = conn === base ? await landOnL1(raw, sig, bh) : null;
  if (err) throw new Error(`Transaction failed: ${JSON.stringify(err)}`);
  return { sig, ms: Date.now() - t0 };
}
export async function send(conn: Connection, ixs: TransactionInstruction[], signer: AppSigner, cu?: number): Promise<Sent> {
  const { tx, bh } = await build(conn, ixs, signer.publicKey, cu);
  const t0 = Date.now();
  // Use the returned transaction: wallets like Solflare return a signed copy instead of signing in place.
  const signed = await signer.signTransaction(tx);
  return sendAndConfirm(conn, signed, bh, t0);
}
/** Several L1 transactions, one wallet approval, sent in order. */
export async function sendBatch(conn: Connection, groups: TransactionInstruction[][], signer: AppSigner): Promise<Sent[]> {
  const built = await Promise.all(groups.map((g) => build(conn, g, signer.publicKey)));
  const signed = await signer.signAllTransactions(built.map((b) => b.tx));
  const out: Sent[] = [];
  for (let i = 0; i < built.length; i++) out.push(await sendAndConfirm(conn, signed[i], built[i].bh, Date.now()));
  return out;
}

// ───── Decoding ─────
/* eslint-disable @typescript-eslint/no-explicit-any */
export const SEALED = 1;
export type Capsule = { id: number; x: number; z: number; radius: number; active: boolean; kind: number; mintIdx: number; amount: bigint; usd: bigint; slipCount: number };
export type Call = { asset: number; side: number; entry: bigint; openedAt: number };
export type LastResult = {
  round: number; player: string; capsuleId: number; kind: number; clawX: number; clawZ: number; alignErrBps: number; gripBps: number; boostBps: number;
  call: Call; exit: bigint; movePpm: number; rollBps: number; outcome: number; mintIdx: number; amount: bigint; usd: bigint; tier: number; ts: number;
};
export type Cabinet = {
  clawX: number; clawZ: number; capsules: Capsule[]; turnOwner: string; turnStartedAt: number; turnExpiresAt: number; round: number;
  pendingVrf: boolean; nonce: number; dropAt: number; dropCapsule: number; queue: string[]; call: Call; tiltRef: bigint; tilts: number; plays: number; wins: number; slips: number; misses: number;
  last: LastResult;
  recentWins: { player: string; mintIdx: number; amount: bigint; usd: bigint; kind: number; ts: number }[];
  board: { player: string; wonUsd: bigint; wins: number; bestPpm: number }[];
};
export const NO_TURN = PublicKey.default.toBase58();
const big = (b: any) => BigInt(b.toString());
const call = (c: any): Call => ({ asset: c.asset, side: c.side, entry: big(c.entry), openedAt: Number(c.openedAt) });
export function decodeCabinet(data: Buffer): Cabinet {
  const c: any = program.coder.accounts.decode("cabinetState", data);
  const q: string[] = [];
  for (let i = 0; i < c.qLen; i++) q.push(c.queue[(c.qHead + i) % c.queue.length].toBase58());
  const L = c.last;
  return {
    clawX: c.clawX, clawZ: c.clawZ, round: Number(c.round), pendingVrf: c.pendingVrf, nonce: Number(c.vrfNonce), dropCapsule: c.dropCapsule, dropAt: Number(c.dropAt),
    capsules: c.capsules.map((k: any) => ({ ...k, amount: big(k.amount), usd: big(k.usd) })),
    turnOwner: c.turnOwner.toBase58(), turnStartedAt: Number(c.turnStartedAt), turnExpiresAt: Number(c.turnExpiresAt), queue: q,
    call: call(c.call), tiltRef: big(c.tiltRef), tilts: Number(c.tilts),
    plays: Number(c.plays), wins: Number(c.wins), slips: Number(c.slips), misses: Number(c.misses),
    last: { ...L, round: Number(L.round), player: L.player.toBase58(), call: call(L.call), exit: big(L.exit), amount: big(L.amount), usd: big(L.usd), ts: Number(L.ts) },
    recentWins: c.recentWins.filter((w: any) => Number(w.ts) > 0)
      .map((w: any) => ({ ...w, player: w.player.toBase58(), amount: big(w.amount), usd: big(w.usd), ts: Number(w.ts) }))
      .sort((a: any, b: any) => b.ts - a.ts),
    board: c.board.map((b: any) => ({ player: b.player.toBase58(), wonUsd: big(b.wonUsd), wins: b.wins, bestPpm: b.bestPpm })).filter((b: any) => b.player !== NO_TURN),
  };
}
export type Profile = { credits: number; plays: number; wins: number; sessionKey: string; pending: bigint[]; faucetLast: number; trades: number };
export function decodeProfile(data: Buffer): Profile {
  const p: any = program.coder.accounts.decode("playerProfile", data);
  return { credits: p.credits, plays: p.plays, wins: p.wins, sessionKey: p.sessionKey.toBase58(), pending: p.pending.map(big), faucetLast: Number(p.faucetLast), trades: p.trades };
}
/** A face-off: `a` opened it on `side`, `b` holds the other side (or the house does). Prices are the oracle's, recorded by the rollup. */
export type FaceOff = {
  id: number; status: number; asset: number; side: number; house: boolean; a: string; b: string; at: number;
  entry: bigint; exit: bigint; movePpm: number; outcome: number; owedA: number; owedB: number; doneAt: number;
};
export const FACE = { OPEN: 1, MATCHED: 2, LIVE: 3, DONE: 4, A_WINS: 1, B_WINS: 2, VOID: 3, DELAY: 2, SECS: 20, OPEN_SECS: 120, GRACE: 6, HOUSE_PPM: 100 } as const;
export function decodeArena(data: Buffer): FaceOff[] {
  const a: any = program.coder.accounts.decode("arena", data);
  return a.slots.filter((x: any) => x.status > 0).map((x: any) => ({ ...x, a: x.a.toBase58(), b: x.b.toBase58(), at: Number(x.at), entry: big(x.entry), exit: big(x.exit), doneAt: Number(x.doneAt) }));
}
/** The prize hanging from the claw. `start` and `grip` are in millionths; `nonce` ties it to the cabinet's pending drop. */
export type Lift = { status: number; asset: number; side: number; nonce: number; openedAt: number; entry: bigint; price: bigint; priceAt: number; start: number; grip: number; steps: number };
export const LIFT = { WAIT: 1, LIVE: 2, OUT: 3, LOST: 4, LANDED: 5, FULL: 1_000_000, DELAY: 2, MAX_SECS: 32 } as const;
export function decodeLift(data: Buffer): Lift {
  const l: any = program.coder.accounts.decode("lift", data);
  return { ...l, nonce: Number(l.nonce), openedAt: Number(l.openedAt), entry: big(l.entry), price: big(l.price), priceAt: Number(l.priceAt) };
}
/** Grip range (capsule centre, capsule edge) from the on-chain config. */
export async function loadGripRange(): Promise<{ max: number; min: number }> {
  const a = await base.getAccountInfo(configPda);
  if (!a) throw new Error("Cabinet config not found");
  const c: any = program.coder.accounts.decode("cabinetConfig", a.data);
  return { max: c.gripMaxBps, min: c.gripMinBps };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const view = (d: Buffer) => new DataView(d.buffer, d.byteOffset, d.byteLength);
/** Oracle feed: price i64 at 73 (USD x 1e8), publish_time i64 at 93, byte 40 = 1 when fully verified. */
export function decodeFeed(a: { data: Buffer; owner: PublicKey } | null): { price: bigint; ts: number } | null {
  if (!a || !a.owner.equals(ORACLE_PROGRAM) || a.data.length < 101 || a.data[40] !== 1) return null;
  const price = view(a.data).getBigInt64(73, true);
  return price > 0n ? { price, ts: Number(view(a.data).getBigInt64(93, true)) } : null;
}

// ───── Instructions ─────
const ata = (mint: PublicKey, owner: PublicKey) => getAssociatedTokenAddressSync(mint, owner, true);
export const ix = {
  initPlayer: (w: PublicKey) => M.initPlayer().accountsPartial({ authority: w, config: configPda, profile: playerPda(w), systemProgram: SystemProgram.programId }).instruction(),
  faucet: (w: PublicKey) => M.faucet().accountsPartial({
    authority: w, config: configPda, profile: playerPda(w), mint: MINTS[0], faucetAuthority: faucetPda, playerAta: ata(MINTS[0], w),
    tokenProgram: TOKEN_PROGRAM_ID, associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID, systemProgram: SystemProgram.programId,
  }).instruction(),
  buyCredits: (w: PublicKey, n: number) => M.buyCredits(n).accountsPartial({
    authority: w, profile: playerPda(w), config: configPda, mint: MINTS[0], playerAta: ata(MINTS[0], w), vault: vaultPda, vaultAta: ata(MINTS[0], vaultPda), tokenProgram: TOKEN_PROGRAM_ID,
  }).instruction(),
  registerSession: (w: PublicKey, key: PublicKey, expires: number) => M.registerSessionKey(key, new BN(expires)).accountsPartial({ authority: w, profile: playerPda(w) }).instruction(),
  delegatePlayer: (w: PublicKey) => M.delegatePlayer().accountsPartial({ authority: w, config: configPda, profile: playerPda(w) }).instruction(),
  claimPrize: (w: PublicKey, i: number) => M.claimPrize(i).accountsPartial({
    authority: w, profile: playerPda(w), config: configPda, mint: MINTS[i], vault: vaultPda, vaultAta: ata(MINTS[i], vaultPda), playerAta: ata(MINTS[i], w),
    tokenProgram: TOKEN_PROGRAM_ID, associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID, systemProgram: SystemProgram.programId,
  }).instruction(),
  joinQueue: (signer: PublicKey, w: PublicKey) => M.joinQueue().accountsPartial({ signer, profile: playerPda(w), config: configPda, cabinet: cabinetPda }).instruction(),
  moveClaw: (signer: PublicKey, w: PublicKey, dx: number, dz: number, seq: number) => M.moveClaw(dx, dz, seq).accountsPartial({ signer, profile: playerPda(w), cabinet: cabinetPda }).instruction(),
  liftClaw: (signer: PublicKey, w: PublicKey, asset: number, side: number) => M.liftClaw(asset, side).accountsPartial({ signer, profile: playerPda(w), config: configPda, cabinet: cabinetPda, lift: liftPda, solFeed: FEEDS[0], btcFeed: FEEDS[1], ethFeed: FEEDS[2] }).instruction(),
  tickLift: () => M.tickLift().accountsPartial({ config: configPda, cabinet: cabinetPda, lift: liftPda, solFeed: FEEDS[0], btcFeed: FEEDS[1], ethFeed: FEEDS[2] }).instruction(),
  landLift: (signer: PublicKey, owner: PublicKey, seed: number) => M.landLift(seed).accountsPartial({ signer, profile: playerPda(owner), config: configPda, cabinet: cabinetPda, lift: liftPda, oracleQueue: VRF_QUEUE }).instruction(),
  dropClaw: (signer: PublicKey, w: PublicKey, seed: number) => M.dropClaw(seed).accountsPartial({
    signer, profile: playerPda(w), config: configPda, cabinet: cabinetPda, solFeed: FEEDS[0], btcFeed: FEEDS[1], ethFeed: FEEDS[2], oracleQueue: VRF_QUEUE,
  }).instruction(),
  // The program ignores the feed of a cash leg, so any feed account will do there.
  trade: (signer: PublicKey, w: PublicKey, from: number, to: number, amount: bigint, minOut: bigint) => M.trade(from, to, new BN(amount.toString()), new BN(minOut.toString())).accountsPartial({
    signer, profile: playerPda(w), cabinet: cabinetPda, fromFeed: FEEDS[Math.max(0, from - 1)], toFeed: FEEDS[Math.max(0, to - 1)],
  }).instruction(),
  leaveQueue: (signer: PublicKey, w: PublicKey) => M.leaveQueue().accountsPartial({ signer, profile: playerPda(w), cabinet: cabinetPda }).instruction(),
  openFace: (signer: PublicKey, w: PublicKey, asset: number, side: number, house: boolean) => M.openFaceoff(asset, side, house).accountsPartial({ signer, profile: playerPda(w), arena: arenaPda }).instruction(),
  joinFace: (signer: PublicKey, w: PublicKey, id: number) => M.joinFaceoff(id).accountsPartial({ signer, profile: playerPda(w), arena: arenaPda }).instruction(),
  cancelFace: (signer: PublicKey, w: PublicKey, id: number) => M.cancelFaceoff(id).accountsPartial({ signer, profile: playerPda(w), arena: arenaPda }).instruction(),
  claimFace: (signer: PublicKey, w: PublicKey) => M.claimFaceoff().accountsPartial({ signer, profile: playerPda(w), arena: arenaPda }).instruction(),
  tickFace: () => M.tickFaceoffs().accountsPartial({ config: configPda, arena: arenaPda, solFeed: FEEDS[0], btcFeed: FEEDS[1], ethFeed: FEEDS[2] }).instruction(),
  heartbeat: () => M.heartbeat().accountsPartial({ config: configPda, cabinet: cabinetPda, solFeed: FEEDS[0] }).instruction(),
  expireTurn: (signer: PublicKey, owner: PublicKey) => M.expireTurn().accountsPartial({ signer, config: configPda, cabinet: cabinetPda, profile: playerPda(owner) }).instruction(),
  // Commit + undelegate the profile and schedule the `settle_prizes` Magic Action on L1 (pays prizes in the same settlement).
  cashOutAndSettle: (w: PublicKey) => M.cashOutAndSettle().accountsPartial({
    authority: w, profile: playerPda(w), config: configPda, cabinet: cabinetPda, vault: vaultPda, program: PROGRAM_ID, magicProgram: MAGIC_PROGRAM, magicContext: MAGIC_CONTEXT,
  }).instruction(),
};

/** The payout action needs the player's token account for every prize mint; create the missing ones (L1, idempotent). */
export async function missingAtaIxs(w: PublicKey): Promise<TransactionInstruction[]> {
  const atas = MINTS.map((m) => ata(m, w));
  const infos = await base.getMultipleAccountsInfo(atas);
  return infos.flatMap((a, i) => (a ? [] : [createAssociatedTokenAccountIdempotentInstruction(w, atas[i], w, MINTS[i])]));
}

/** Wallet SOL, profile account and the four token balances in one request. */
export async function readWallet(w: PublicKey) {
  const [acc, profile, ...tokens] = await base.getMultipleAccountsInfo([w, playerPda(w), ...MINTS.map((m) => ata(m, w))]);
  return {
    sol: (acc?.lamports ?? 0) / LAMPORTS_PER_SOL,
    profile,
    tokens: tokens.map((t) => (t ? view(t.data).getBigUint64(64, true) : 0n)),
  };
}

export const explorerTx = (sig: string, er = false) =>
  er ? `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent(ER_URL)}` : `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
export const explorerAddr = (a: string) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

// ───── Errors ─────
const PLAIN: Record<string, string> = {
  notYourTurn: "Your turn is over.",
  turnExpired: "Time ran out before that reached the machine.",
  noCredits: "No credits left. Cash out, then start a new session.",
  alreadyQueued: "You are already in the queue.",
  queueFull: "The queue is full. Try again in a moment.",
  stillQueued: "Finish your turn before cashing out.",
  vaultInsolvent: "The vault can't cover that much of this asset right now. Trade a smaller amount or pick another asset.",
  stalePrice: "The oracle price is stale. Try again in a second.",
  slippage: "The price moved more than 1% while trading. Try again.",
  nothingToTrade: "You don't hold enough of that asset.",
  faceOffBusy: "You are already in a face-off. One at a time.",
  faceOffGone: "Someone else took that face-off, or it was withdrawn.",
  noFreeSlot: "Eight face-offs are already running here. Take one of them or try again in a few seconds.",
  faucetCooldown: "The demo dUSDC faucet pays once per hour per wallet.",
  sessionExpired: "Your session expired. Cash out, then start a new one.",
  sessionKeyNotAllowed: "Your session expired. Cash out, then start a new one.",
};
/** Turn an RPC or program error into one plain sentence. */
export function explain(e: unknown): string {
  const t = String((e as Error)?.message ?? e);
  const hex = /custom program error: 0x([0-9a-f]+)/i.exec(t), dec = /"Custom":(\d+)/.exec(t);
  const code = hex ? parseInt(hex[1], 16) : dec ? Number(dec[1]) : null;
  const known = code === null ? undefined : program.idl.errors?.find((x) => x.code === code);
  if (known) return PLAIN[known.name[0].toLowerCase() + known.name.slice(1)] ?? `${known.msg ?? known.name}.`;
  if (/User rejected|rejected the request/i.test(t)) return "You declined the signature.";
  if (/429|Too many requests/i.test(t)) return "The devnet RPC is rate limiting this network. Try again in a few seconds.";
  if (/Failed to fetch|NetworkError/i.test(t)) return "Can't reach the network. Check your connection and try again.";
  return t.split("\n")[0].slice(0, 180);
}
