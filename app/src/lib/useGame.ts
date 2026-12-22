"use client";
// The turn loop and every player action. Components only render what this returns.
import { useCallback, useEffect, useRef, useState } from "react";
import { Connection, LAMPORTS_PER_SOL, PublicKey, type TransactionInstruction } from "@solana/web3.js";
import {
  FACE, LIFT, type AppSigner, type Cabinet, type Capsule, type FaceOff, type LastResult, type Sent, NO_TURN, PLAY_PRICE, floorKey, PROGRAM_ID, SYMBOLS, base, decodeProfile, erFor, erPublic, explain,
  arenaPda, decodeArena, ix, keypairSigner, loadGripRange, missingAtaIxs, playerPda, readWallet, send, sendBatch, short,
} from "./chain";
import { HELD, SLIP, movePpm, quoteTrade } from "./math";
import { amountOf, arrow, signed, usd } from "./format";
import { chainNow, market } from "./market";
import { newSession } from "./burner";
import { predict } from "./predict";
import { sfx } from "./sound";
import { useArena } from "./useArena";
import { useCabinet } from "./useCabinet";
import { useLift } from "./useLift";
import { usePlayer } from "./usePlayer";

const SESSION_SECS = 4 * 3600;
const GUEST_CREDITS = 10;
const MIN_SOL = 0.02;
/** How late the scheduler may be before a page ticks the face-offs itself. A price later than 6 s voids the match. */
export const FAUCET_URL = "https://faucet.solana.com";

export type View = "floor" | "top" | "tour";
export type Anim = { phase: "idle" | "drop" | "hold" | "lift"; t0: number; outcome?: number; capsule?: Capsule; hung?: boolean };
export type ProofItem = { label: string; sig: string; er: boolean; ms?: number };
export type Outcome = { last: LastResult; mine: boolean };
export type Step = { label: string; state: "todo" | "now" | "done"; ms?: number };
export type Toast = { text: string; tone: "up" | "down" | "flat" };
export type Stage = "intro" | "opening" | "loading" | "deposit" | "resume" | "ready" | "queued" | "turn" | "resolving";

const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const idle = (): Anim => ({ phase: "idle", t0: performance.now() });
const sessionBase = (w: string) => `clawstreet.base.${w}${floorKey}`;

export function useGame() {
  const player = usePlayer();
  const { me, actor, signer, refresh } = player;
  const [claw, setClaw] = useState({ x: 120, z: 120 });
  const [anim, setAnim] = useState<Anim>({ phase: "idle", t0: 0 });
  const [view, setView] = useState<View>("tour");
  const [range, setRange] = useState<{ max: number; min: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsSol, setNeedsSol] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [result, setResult] = useState<Outcome | null>(null);
  const [pick, setPick] = useState({ asset: 1, side: 1 });
  const [proof, setProof] = useState<ProofItem[]>([]);
  const [now, setNow] = useState(0);
  const vec = useRef({ x: 0, z: 0 });
  const inflight = useRef(0);
  const lastMove = useRef(0);
  const seq = useRef(1);
  const droppedAt = useRef(-1e9);
  const meRef = useRef(me);
  meRef.current = me;

  const log = useCallback((label: string, s: Sent, er: boolean) => setProof((p) => [{ label, sig: s.sig, er, ms: s.ms }, ...p].slice(0, 80)), []);
  const say = useCallback((t: Toast) => setToast(t), []);
  /** News about the floor or other players. It never covers a message about your own play. */
  const mention = useCallback((t: Toast) => setToast((now) => now ?? t), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 5000); return () => clearTimeout(t); }, [toast]);
  useEffect(() => { setNow(chainNow()); const t = setInterval(() => setNow(chainNow()), 250); return () => clearInterval(t); }, []);
  useEffect(() => {
    let alive = true;
    const load = () => loadGripRange().then((r) => alive && setRange(r)).catch(() => { if (alive) setTimeout(load, 4000); });
    void load();
    return () => { alive = false; };
  }, []);

  // ───── A drop settled ─────
  const onResult = useCallback((before: Cabinet, after: Cabinet) => {
    const L = after.last, mine = L.player === meRef.current;
    setClaw({ x: L.clawX, z: L.clawZ });
    setAnim({ phase: "lift", t0: performance.now(), outcome: L.outcome, hung: L.call.asset > 0, capsule: before.capsules.find((c) => c.active && c.id === L.capsuleId) });
    setTimeout(() => setAnim(idle()), L.outcome === HELD ? 2100 : 1000);
    if (L.outcome === HELD) sfx.win(); else if (L.outcome === SLIP) sfx.slip(); else sfx.miss();
    if (mine) { setResult({ last: L, mine }); void refresh(); }
    else {
      const who = short(L.player);
      mention(L.outcome === HELD ? { text: `${who} grabbed ${amountOf(L.mintIdx, L.amount)}, worth ${usd(L.usd)}`, tone: "up" } : { text: `${who} ${L.outcome === SLIP ? "lost the grip: the capsule slid toward the chute" : "missed"}`, tone: "flat" });
    }
  }, [refresh, mention]);
  const { cab, offline } = useCabinet(onResult, droppedAt);
  // The lift belongs to the pending drop, or it is an old one.
  const lifted = useLift(), lift = cab?.pendingVrf && lifted?.nonce === cab.nonce ? lifted : null;
  const liftRef = useRef(lift);
  liftRef.current = lift;
  const cabRef = useRef(cab);
  cabRef.current = cab;

  const myTurn = !!cab && !!me && cab.turnOwner === me;
  const queuePos = cab && me ? cab.queue.indexOf(me) : -1;
  const turnLeft = cab && cab.turnOwner !== NO_TURN ? Math.max(0, cab.turnExpiresAt - now) : 0;
  const canControl = myTurn && !!actor && !cab.pendingVrf && turnLeft > 0 && anim.phase === "idle";
  const profile = player.profile;

  let stage: Stage = "intro";
  if (steps) stage = "opening";
  else if (!signer) stage = "intro";
  else if (!player.loaded) stage = "loading";
  else if (!player.delegated) stage = "deposit";
  else if (!actor) stage = "resume";
  else if (myTurn && (cab.pendingVrf || anim.phase === "drop" || anim.phase === "hold")) stage = "resolving";
  else if (myTurn && turnLeft > 0) stage = "turn";
  else if (queuePos >= 0) stage = "queued";
  else stage = "ready";

  // Follow the chain unless our own moves are still on their way.
  useEffect(() => {
    if (cab && anim.phase === "idle" && inflight.current === 0 && performance.now() - lastMove.current > 600) setClaw({ x: cab.clawX, z: cab.clawZ });
  }, [cab, anim.phase]);
  // Someone else's drop: start the claw when the roll is requested.
  useEffect(() => {
    if (!cab?.pendingVrf || cab.turnOwner === meRef.current) return;
    droppedAt.current = performance.now();
    setAnim({ phase: "drop", t0: performance.now() });
    const t = setTimeout(() => setAnim((a) => (a.phase === "drop" ? { phase: "hold", t0: performance.now() } : a)), 900);
    return () => clearTimeout(t);
  }, [cab?.pendingVrf, cab?.turnOwner]);
  const wasMine = useRef(false), turnRound = useRef(-1), turnStart = useRef(0);
  useEffect(() => {
    if (myTurn && !wasMine.current) { sfx.turn(); setResult(null); setView("floor"); turnRound.current = cabRef.current!.last.round; }
    // The turn ended and no drop settled: the clock ran out (a cancelled drop refunds its credit and is logged separately).
    if (!myTurn && wasMine.current && cabRef.current?.last.round === turnRound.current && droppedAt.current < turnStart.current) say({ text: "Time ran out before you dropped. That turn is spent.", tone: "down" });
    if (myTurn !== wasMine.current) turnStart.current = performance.now();
    wasMine.current = myTurn;
  }, [myTurn, say]);
  useEffect(() => { if (signer) setView((v) => (v === "tour" ? "floor" : v)); }, [signer]);
  // The heartbeat moved the floor.
  const tilt = useRef<{ n: number; ref: bigint } | null>(null);
  useEffect(() => {
    if (!cab) return;
    const t = tilt.current;
    if (t && cab.tilts > t.n && t.ref > 0n) {
      const ppm = movePpm(t.ref, cab.tiltRef);
      mention({ text: `SOL ${arrow(ppm)} ${signed(ppm / 1e4, 3)}%. The floor tilted ${ppm > 0 ? "right" : "left"}.`, tone: ppm > 0 ? "up" : "down" });
      sfx.servo();
    }
    tilt.current = { n: cab.tilts, ref: cab.tiltRef };
  }, [cab, mention]);

  // ───── Joystick and keys → throttled move_claw, predicted locally ─────
  useEffect(() => {
    if (!canControl || !actor || !me) return;
    const owner = new PublicKey(me);
    let ramp = 0;
    const t = setInterval(async () => {
      const v = vec.current;
      if (Math.hypot(v.x, v.z) < 0.12 || inflight.current > 14) { if (inflight.current <= 14) ramp = 0; return; }
      // Tap for a nudge, hold to travel.
      ramp = Math.min(1, ramp + 0.25);
      const dx = Math.round(v.x * 80 * ramp), dz = Math.round(v.z * 80 * ramp);
      if (!dx && !dz) return;
      setClaw((c) => ({ x: Math.max(0, Math.min(1000, c.x + dx)), z: Math.max(0, Math.min(1000, c.z + dz)) }));
      sfx.whirr();
      inflight.current++;
      lastMove.current = performance.now();
      try { log("Move claw", await send(await erFor(actor), [await ix.moveClaw(actor.publicKey, owner, dx, dz, seq.current++)], actor), true); }
      catch (e) { setError(explain(e)); }
      finally { inflight.current--; lastMove.current = performance.now(); }
    }, 120);
    return () => clearInterval(t);
  }, [canControl, actor, me, log]);

  // ───── The rollup ticks the cabinet by itself. Step in only if a turn or a roll is stuck ─────
  useEffect(() => {
    if (!actor) return;
    let next = 0;
    const t = setInterval(async () => {
      const c = cabRef.current, at = chainNow();
      if (!c || Date.now() < next) return;
      const stuck = c.pendingVrf && at > c.dropAt + 31; // never true while a prize hangs: `dropAt` is set when it lands
      const expired = c.turnOwner !== NO_TURN && !c.pendingVrf && at > c.turnExpiresAt + 8;
      if (!stuck && !expired) return;
      next = Date.now() + 5000 + Math.random() * 2000;
      try {
        const i = stuck ? await ix.expireTurn(actor.publicKey, new PublicKey(c.turnOwner)) : await ix.heartbeat();
        log(stuck ? "Cancel overdue drop, refund credit" : "End expired turn", await send(await erFor(actor), [i], actor), true);
        if (stuck) { setAnim(idle()); void refresh(); }
      } catch { /* another client got there first */ }
    }, 1000);
    return () => clearInterval(t);
  }, [actor, log, refresh]);

  // ───── A lift: the scheduler feeds it prices. Land a finished one, and end one that ran out of time if the scheduler has gone quiet ─────
  useEffect(() => {
    if (!actor) return;
    let next = 0, outAt = 0;
    const t = setInterval(async () => {
      const l = liftRef.current, c = cabRef.current;
      if (l?.status !== LIFT.OUT) outAt = 0; else outAt ||= Date.now();
      if (!l || !c || Date.now() < next) return;
      const mine = c.turnOwner === meRef.current;
      const land = l.status === LIFT.OUT && (mine || Date.now() - outAt > 4000);
      const quiet = (l.status === LIFT.WAIT || l.status === LIFT.LIVE) && chainNow() > l.openedAt + LIFT.MAX_SECS + 1;
      if (!land && !quiet) return;
      next = Date.now() + (land ? 2500 : 1000);
      try {
        const i = land ? await ix.landLift(actor.publicKey, new PublicKey(c.turnOwner), Math.floor(Math.random() * 256)) : await ix.tickLift();
        log(land ? (mine ? "Land the prize, refill by VRF" : "Land another player's lift") : "End a lift that ran out of time", await send(await erFor(actor), [i], actor, 400_000), true);
      } catch { /* somebody else sent it first */ }
    }, 250);
    return () => clearInterval(t);
  }, [actor, log]);
  // Hear the price: a tick up or down for every step of a lift.
  const heardGrip = useRef(0);
  useEffect(() => {
    if (lift && lift.status === LIFT.LIVE && lift.steps > 1 && lift.grip !== heardGrip.current) sfx.tick(lift.grip / LIFT.FULL);
    heardGrip.current = lift?.grip ?? 0;
  }, [lift]);

  // ───── Face-offs: results, and plays that are owed ─────
  const faces = useArena((f) => {
    if (f.a !== meRef.current && f.b !== meRef.current) return;
    const mine = (f.a === meRef.current) === (f.outcome === FACE.A_WINS);
    if (f.outcome === FACE.VOID) say({ text: `${f.exit > 0n ? "A dead heat." : f.house || f.b !== PublicKey.default.toBase58() ? "The price came too late to be fair." : "Nobody faced you in time."} Your play comes back.`, tone: "flat" });
    else { say({ text: `${SYMBOLS[f.asset]} ${arrow(f.movePpm)} ${signed(f.movePpm / 1e4, 3)}%. ${mine ? "You won the face-off: two plays for you" : `${f.house ? "The house" : "Your rival"} takes your play`}.`, tone: mine ? "up" : "down" }); if (mine) sfx.win(); else sfx.slip(); }
  });
  const facesRef = useRef(faces);
  facesRef.current = faces;
  useEffect(() => {
    if (!actor) return;
    let next = 0;
    const t = setInterval(async () => {
      if (Date.now() < next) return;
      // Collect our own winnings at once. Deliver somebody else's if they have not picked them up after 30 s.
      const due = facesRef.current?.flatMap((f) => [...(f.owedA ? [{ k: f.a, at: f.doneAt }] : []), ...(f.owedB ? [{ k: f.b, at: f.doneAt }] : [])])
        .find((d) => d.k === meRef.current || (chainNow() > d.at + 30 && Math.random() < 0.1));
      if (!due) return;
      next = Date.now() + 3000;
      try {
        log(due.k === meRef.current ? "Collect the plays from your face-off" : "Deliver another player's face-off winnings", await send(await erFor(actor), [await ix.claimFace(actor.publicKey, new PublicKey(due.k))], actor), true);
        void refresh();
      } catch { /* already delivered, or the owner has cashed out */ }
    }, 1000);
    return () => clearInterval(t);
  }, [actor, log, refresh]);

  // ───── The rollup's scheduler ticks face-offs every second. If it has gone quiet, any open page returns the overdue stakes ─────
  useEffect(() => {
    if (!actor) return;
    let next = 0;
    const t = setInterval(async () => {
      if (Date.now() < next || !facesRef.current?.some((f) => f.status !== FACE.DONE && chainNow() > f.at + (f.status === FACE.LIVE ? FACE.SECS + FACE.GRACE : f.status === FACE.MATCHED ? FACE.DELAY + FACE.GRACE : FACE.OPEN_SECS) + 1)) return;
      next = Date.now() + 1500;
      try { log("Close an overdue face-off", await send(await erFor(actor), [await ix.tickFace()], actor), true); } catch { /* the next try is in 1.5 s */ }
    }, 500);
    return () => clearInterval(t);
  }, [actor, log]);

  // ───── Actions ─────
  const run = async (label: string, f: () => Promise<void>) => {
    if (busy) return;
    setBusy(label); setError(null);
    try { await f(); } catch (e) { setError(explain(e)); }
    finally { setBusy(null); setSteps(null); void refresh(); }
  };

  /** Fund if needed, then one L1 transaction: profile, demo dUSDC, credits, session key, delegation. */
  const openSession = async (s: AppSigner, want: number) => {
    const w = s.publicKey, key = w.toBase58();
    const list: Step[] = ["Get devnet SOL for fees", "Open your account and buy credits", "Move your account to the live rollup"].map((label) => ({ label, state: "todo" }));
    let t0 = Date.now();
    const at = (i: number) => {
      list.forEach((x, k) => { if (k < i && x.state !== "done") { x.state = "done"; x.ms = Date.now() - t0; } if (k === i) x.state = "now"; });
      t0 = Date.now();
      setSteps(list.map((x) => ({ ...x })));
    };
    at(0);
    setNeedsSol(false);
    let wallet = await readWallet(w);
    if (wallet.sol < MIN_SOL) {
      const paid = await drip(key);
      for (let i = 0; i < (paid ? 25 : 2) && wallet.sol < MIN_SOL / 2; i++) { await pause(1000); wallet = await readWallet(w); }
      if (wallet.sol < MIN_SOL / 2) { setNeedsSol(true); throw new Error("The devnet SOL faucets are busy. Send a little devnet SOL to your address, then try again."); }
    }
    at(1);
    if (wallet.profile && !wallet.profile.owner.equals(PROGRAM_ID)) return; // already on the rollup
    const prof = wallet.profile ? decodeProfile(wallet.profile.data) : null;
    const ixs: TransactionInstruction[] = [];
    if (!prof) ixs.push(await ix.initPlayer(w));
    let credits = want;
    if (wallet.tokens[0] < PLAY_PRICE * BigInt(want)) {
      const wait = prof?.faucetLast ? prof.faucetLast + 3600 - chainNow() : 0;
      if (wait <= 0) ixs.push(await ix.faucet(w));
      else {
        credits = Number(wallet.tokens[0] / PLAY_PRICE);
        if (credits + (prof?.credits ?? 0) === 0) throw new Error(`No dUSDC left. The demo faucet refills in ${Math.ceil(wait / 60)} min.`);
      }
    }
    if (credits > 0) ixs.push(await ix.buyCredits(w, credits));
    const session = newSession(key, SESSION_SECS);
    ixs.push(await ix.registerSession(w, session.kp.publicKey, session.expires), await ix.delegatePlayer(w));
    log(`Open session: ${credits} credits, session key, delegate`, await send(base, ixs, s, 400_000), false);
    localStorage.setItem(sessionBase(key), String(prof?.plays ?? 0));
    sfx.coin();
    at(2);
    const auth = erFor(keypairSigner(session.kp)).catch(() => null); // warm up the rollup login
    for (let i = 0; i < 30 && !(await erPublic.getAccountInfo(playerPda(w))); i++) await pause(700);
    await auth;
    await refresh();
  };
  const drip = async (address: string): Promise<boolean> => {
    try {
      const r = await fetch("/api/drip", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: address }) });
      if (r.ok && (await r.json()).ok) return true;
    } catch { /* fall through to the public faucet */ }
    try { await new Connection("https://api.devnet.solana.com", { disableRetryOnRateLimit: true }).requestAirdrop(new PublicKey(address), LAMPORTS_PER_SOL / 10); return true; } catch { return false; }
  };

  const playAsGuest = () => run("Opening your account", () => openSession(player.enterAsGuest(), GUEST_CREDITS));
  const deposit = (credits: number) => run("Opening your account", async () => { if (signer) await openSession(signer, credits); });

  const act = (label: string, f: (a: AppSigner, w: PublicKey) => Promise<void>) => run(label, async () => { if (actor && me) await f(actor, new PublicKey(me)); });
  const join = () => act("Starting your turn", async (a, w) => {
    log("Start turn", await send(await erFor(a), [await ix.joinQueue(a.publicKey, w)], a), true);
    sfx.coin();
  });
  const leaveQueue = () => act("Leaving the line", async (a, w) => { log("Leave the line, credit returned", await send(await erFor(a), [await ix.leaveQueue(a.publicKey, w)], a), true); });
  const openFace = (asset: number, side: number, house: boolean) => act("Staking your play", async (a, w) => {
    log(`Face-off: ${side > 0 ? "long" : "short"} ${SYMBOLS[asset]}${house ? " against the house" : ""}`, await send(await erFor(a), [await ix.openFace(a.publicKey, w, asset, side, house)], a), true);
    sfx.coin();
  });
  const joinFace = (f: FaceOff) => act("Staking your play", async (a, w) => {
    log(`Face-off: ${f.side > 0 ? "short" : "long"} ${SYMBOLS[f.asset]} against ${short(f.a)}`, await send(await erFor(a), [await ix.joinFace(a.publicKey, w, f.id)], a), true);
    sfx.clink();
  });
  const cancelFace = (id: number) => act("Withdrawing", async (a, w) => { log("Withdraw face-off, play returned", await send(await erFor(a), [await ix.cancelFace(a.publicKey, w, id)], a), true); });
  const drop = () => {
    if (!canControl) return;
    return act("Dropping", async (a, w) => {
      vec.current = { x: 0, z: 0 };
      for (let i = 0; i < 30 && inflight.current > 0; i++) await pause(80);
      droppedAt.current = performance.now();
      setAnim({ phase: "drop", t0: performance.now() });
      sfx.servo();
      const er = await erFor(a).catch((e) => { setAnim(idle()); throw e; });
      const roll = async () => log("Drop claw, request the roll", await send(er, [await ix.dropClaw(a.publicKey, w, Math.floor(Math.random() * 256))], a, 400_000), true);
      try {
        if (cab && range && predict(cab, claw, range).capsule === null) await roll(); // nothing below: a plain miss
        else log(`Lift: ${pick.side > 0 ? "long" : "short"} ${SYMBOLS[pick.asset]}`, await send(er, [await ix.liftClaw(a.publicKey, w, pick.asset, pick.side)], a, 400_000), true);
      } catch (e) {
        // The capsule moved out from under the claw while we dropped.
        if (/NothingToLift|0x1791|"Custom":6033/.test(String((e as Error)?.message))) await roll().catch((x) => { setAnim(idle()); throw x; });
        else { setAnim(idle()); throw e; }
      }
      // The result can land before this confirmation: only move on from the drop itself.
      setAnim((x) => (x.phase === "drop" ? { phase: "hold", t0: performance.now() } : x));
      sfx.drumroll();
    });
  };
  const trade = (from: number, to: number, amount: bigint) => act("Trading", async (a, w) => {
    const q = market().quotes;
    if (!q[from] || !q[to]) throw new Error("Waiting for a live price. Try again in a second.");
    const out = quoteTrade(from, to, amount, q[from].price, q[to].price);
    const s = await send(await erFor(a), [await ix.trade(a.publicKey, w, from, to, amount, (out * 99n) / 100n)], a);
    log(`Trade ${amountOf(from, amount)} for ${amountOf(to, out)}`, s, true);
    sfx.clink();
    say({ text: `Filled in ${s.ms} ms: ${amountOf(from, amount)} for about ${amountOf(to, out)}`, tone: "up" });
  });

  const cashOut = () => run("Cashing out", async () => {
    if (!signer) return;
    const w = signer.publicKey;
    if (faces?.some((f) => (f.a === me || f.b === me) && f.status !== FACE.DONE)) throw new Error("Your face-off is still running. Cash out when it ends.");
    const er = await erFor(signer);
    // Plays can only be credited while the session is open, so collect them before it closes.
    const owed = async () => { const a = await erPublic.getAccountInfo(arenaPda); return !!a && decodeArena(a.data).some((f) => (f.a === me && f.owedA > 0) || (f.b === me && f.owedB > 0)); };
    if (await owed()) {
      try { log("Collect the plays from your face-off", await send(er, [await ix.claimFace(w, w)], signer), true); }
      catch (e) { if (await owed()) throw e; } // the automatic collection got there first
    }
    const live = await er.getAccountInfo(playerPda(w));
    const won = (live ? decodeProfile(live.data).pending : []).flatMap((v, i) => (v > 0n ? [amountOf(i, v)] : []));
    if (won.length) {
      // The payout runs on L1 right after settlement and pays into these accounts, so they must exist first.
      const atas = await missingAtaIxs(w);
      if (atas.length) log("Create token accounts for your prizes", await send(base, atas, signer), false);
    }
    log("Cash out: settle to Solana and pay prizes", await send(er, [await ix.cashOutAndSettle(w)], signer), true);
    const home = async () => { const a = await base.getAccountInfo(playerPda(w)); return a && a.owner.equals(PROGRAM_ID) ? decodeProfile(a.data) : null; };
    let p = await home();
    for (let i = 0; i < 40 && !p; i++) { await pause(1000); p = await home(); }
    if (!p) throw new Error("Solana has not confirmed the settlement yet. Your prizes are safe; try again in a few seconds.");
    for (let i = 0; i < 12 && p.pending.some((v) => v > 0n); i++) { await pause(1000); p = (await home()) ?? p; }
    if (p.pending.some((v) => v > 0n)) await claim();
    else if (won.length) {
      const [last] = await base.getSignaturesForAddress(playerPda(w), { limit: 1 });
      if (last) setProof((x) => [{ label: "Prizes paid to your wallet on Solana", sig: last.signature, er: false }, ...x]);
    }
    if (won.length) sfx.win();
    say({ text: won.length ? `Paid to your wallet: ${won.join(", ")}` : "Session closed. Nothing to pay out.", tone: won.length ? "up" : "flat" });
  });
  /** Fallback if the automatic payout did not run: claim each prize on L1. */
  const claim = async () => {
    if (!signer) return;
    const w = signer.publicKey, a = await base.getAccountInfo(playerPda(w));
    const pending = a ? decodeProfile(a.data).pending : [];
    const due = pending.flatMap((v, i) => (v > 0n ? [i] : []));
    const groups = await Promise.all(due.map(async (i) => [await ix.claimPrize(w, i)]));
    (await sendBatch(base, groups, signer)).forEach((s, k) => log(`Claim ${amountOf(due[k], pending[due[k]])}`, s, false));
  };

  const moves = proof.filter((p) => p.er && p.ms && p.label === "Move claw").slice(0, 20);
  const latency = moves.length ? Math.round(moves.reduce((s, m) => s + m.ms!, 0) / moves.length) : null;
  const spent = me && profile ? Math.max(0, profile.plays - Number(localStorage.getItem(sessionBase(me)) ?? 0)) : 0;

  return {
    player, cab, offline, claw, anim, view, setView, range, busy, error, setError, needsSol, toast, steps, result, setResult, proof, latency, now, vec,
    stage, lift, pick, setPick, myTurn, queuePos, turnLeft, canControl, spent, claimable: !player.delegated && !!profile?.pending.some((v) => v > 0n),
    faces, openFace, joinFace, cancelFace, leaveQueue, playAsGuest, deposit, join, drop, trade, cashOut, claimAll: () => run("Claiming", claim),
  };
}
export type Game = ReturnType<typeof useGame>;
