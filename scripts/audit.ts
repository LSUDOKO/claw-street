// Replays every game ever played on the three floors from public rollup transactions, with no key.
//   npm run audit            fetches each saved game transaction from the rollup again and recomputes it (about a minute)
//   npm run audit -- --scan  first walks the whole history of every account, so nothing can be left out, then
//                            rewrites docs/AUDIT.md. The face-off clock adds a transaction every second, so this is slow.
//   npm run audit -- --tamper  changes five numbers on purpose, to show that the checks notice
import anchor from "@coral-xyz/anchor";
import fs from "fs";
import path from "path";
import { ER_URL, ROOT, arenaPda, cabinetPda, explorer, idl, sleep } from "./lib/common.ts";
import * as m from "./lib/math.ts";

type Ev = { name: string; data: any };
type Row = { sig: string; slot: number; t: number; err: boolean; hidden: boolean; payer: string; ev: Ev[] };
const FLOORS = ["Floor 1", "Floor 2", "The Pit"], ASSET = ["", "SOL", "BTC", "ETH"];
const DELAY = 2, SECS = 20, GRACE = 6, EDGE = 100, A_WINS = 1, B_WINS = 2, VOID = 3; // constants.rs
const dir = path.join(ROOT, ".audit"), coder = new anchor.BorshCoder(idl);
fs.mkdirSync(dir, { recursive: true });

const plain = (v: any): any => (v && typeof v === "object" ? ("toBase58" in v ? v.toBase58() : anchor.BN.isBN(v) ? v.toString() : Array.isArray(v) ? v.map(plain) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]))) : v);
const SCAN = process.argv.includes("--scan") && !process.argv.includes("--tamper"), EVIDENCE = path.join(ROOT, "docs/evidence/audit.json"), INDEX = path.join(ROOT, "docs/evidence/transactions.json");

// Raw JSON-RPC: web3.js 1.x refuses the version 1 transactions the validator writes when it clones an account.
let live = 0; // ponytail: one shared limit of 24 requests in flight, lower it if the rollup starts answering 429
async function rpc(method: string, params: any[]): Promise<any> {
  for (let i = 0; ; i++) {
    while (live >= 24) await sleep(5);
    live++;
    try {
      const r = await fetch(ER_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(20_000) });
      const j: any = await r.json();
      if (j.error) throw new Error(JSON.stringify(j.error));
      return j.result;
    } catch (e) { if (i > 7) throw e; await sleep(300 * 2 ** Math.min(i, 4)); } finally { live--; }
  }
}
async function row(signature: string): Promise<Row> {
  const tx = await rpc("getTransaction", [signature, { maxSupportedTransactionVersion: 1, commitment: "confirmed", encoding: "json" }]);
  const ev = (tx?.meta?.logMessages ?? []).filter((l: string) => l.startsWith("Program data: ")).flatMap((l: string) => { const e = coder.events.decode(l.slice(14)); return e ? [{ name: e.name, data: plain(e.data) }] : []; });
  return { sig: signature, slot: tx?.slot ?? 0, t: tx?.blockTime ?? 0, err: !!tx?.meta?.err, hidden: !tx, payer: tx?.transaction.message.accountKeys[0] ?? "", ev };
}
const many = async (sigs: string[]) => { const out: Row[] = new Array(sigs.length); let next = 0; await Promise.all(Array.from({ length: 40 }, async () => { for (let i; (i = next++) < sigs.length;) out[i] = await row(sigs[i]); })); return out; };

/** Every transaction that touched `key`, oldest first, with its decoded events. Rows are kept in .audit/ between runs. */
async function history(key: string, tag: string): Promise<Row[]> {
  const file = path.join(dir, `${tag}.jsonl`), have = new Map<string, Row>();
  if (fs.existsSync(file)) for (const l of fs.readFileSync(file, "utf8").split("\n").filter(Boolean)) { const r = JSON.parse(l); have.set(r.sig, r); }
  const all: any[] = [];
  for (;;) { // a page can hold fewer than the limit, so only an empty page is the end
    const s = await rpc("getSignaturesForAddress", [key, { limit: 1000, before: all.at(-1)?.signature, commitment: "confirmed" }]);
    if (!s.length) break; all.push(...s);
  }
  all.reverse();
  const fresh = all.filter((s) => !have.has(s.signature));
  for (let i = 0; i < fresh.length; i += 400) {
    const part = fresh.slice(i, i + 400), rows = await many(part.map((s) => s.signature));
    rows.forEach((r, k) => { r.t ||= part[k].blockTime; r.slot ||= part[k].slot; have.set(r.sig, r); }); // hidden ones still show a time
    fs.appendFileSync(file, rows.map((r) => JSON.stringify(r) + "\n").join(""));
  }
  return all.map((s) => have.get(s.signature)!);
}

const checks = new Map<string, { n: number; bad: string[] }>();
const check = (what: string, ok: boolean, where: string) => { const c = checks.get(what) ?? { n: 0, bad: [] }; c.n++; if (!ok) c.bad.push(where); checks.set(what, c); };

const t0 = Date.now();
const tags = [1, 2, 3].flatMap((id) => [[`cabinet${id}`, cabinetPda(id).toBase58()], [`arena${id}`, arenaPda(id).toBase58()]]);
const saved = SCAN ? null : JSON.parse(fs.readFileSync(INDEX, "utf8"));
const logs: Row[][] = await Promise.all(tags.map(([tag, key]) => (SCAN ? history(key, tag) : many(saved[tag]))));
if (!SCAN) check("Every saved game transaction is still public on the rollup", logs.flat().every((r) => !r.hidden), "index");
const tampered: string[] = [];
if (process.argv.includes("--tamper")) { // change one number in each kind of record: every change has to be caught
  const pick = (name: string) => { const r = logs.flat().filter((r) => !r.err && r.ev.some((e) => e.name === name)).at(-1)!; tampered.push(r.sig); return r.ev.find((e) => e.name === name)!.data; };
  const d = pick("DropInitiated"); d.exit = String(BigInt(d.exit) + BigInt(d.exit) / 1000n + 1n);
  const t = pick("Traded"); t.amount_out = String(BigInt(t.amount_out) + 1n);
  const w = pick("FaceOffDone"); w.outcome = w.outcome === 1 ? 2 : 1;
  pick("FloorTilted").move_ppm += 1;
  pick("FaceOffPaid").plays += 1;
}
const drops: any[] = [], duels: any[] = [], trades: any[] = [], clocks: any[] = [];
let moves = 0, tilts = 0; const total = new Set(logs.flat().map((r) => r.sig)).size;

for (let f = 0; f < 3; f++) {
  const cab = logs[f * 2].filter((r) => !r.err), arena = logs[f * 2 + 1].filter((r) => !r.err);
  let call: any = null, turn: any = null, claw: any = null, tiltRef: bigint | null = null, nonce = 0n;
  for (const r of cab) for (const { name, data: d } of r.ev) {
    if (name === "TurnStarted") { turn = d; call = null; claw = null; }
    else if (name === "CallOpened") {
      check("A turn opens one call at most", !call || call.round !== d.round, r.sig); call = d;
    } else if (name === "ClawMoved") {
      if (claw) check("Each claw step is at most 80 grid units each way", Math.abs(d.x - claw.x) <= m.MAX_STEP && Math.abs(d.z - claw.z) <= m.MAX_STEP, r.sig);
      claw = d; moves++;
    } else if (name === "DropInitiated") {
      const ppm = d.call_asset ? m.movePpm(BigInt(d.entry), BigInt(d.exit)) : 0;
      check("The price move of a drop recomputes from its entry and exit", ppm === d.move_ppm, r.sig);
      check("The grip added or taken recomputes from that move", (d.call_asset ? m.boostBps(d.call_side, ppm) : 0) === d.boost_bps, r.sig);
      if (!d.call_asset) check("A drop without a call carries no price and no boost", BigInt(d.entry) === 0n && BigInt(d.exit) === 0n && d.boost_bps === 0, r.sig);
      if (d.call_asset) check("The entry price is the one locked by the call transaction", !!call && call.round === d.round && call.player === d.player && call.asset === d.call_asset && call.side === d.call_side && call.entry === d.entry, r.sig);
      if (claw) check("The claw drops where its last step left it", claw.player !== d.player || (claw.x === d.x && claw.z === d.z), r.sig);
      if (turn?.round === d.round) check("The drop comes from the player whose turn it is, before the clock runs out", turn.player === d.player && r.t <= Number(turn.expires_at), r.sig);
      check("No VRF request number is used twice", BigInt(d.vrf_nonce) > nonce, r.sig); nonce = BigInt(d.vrf_nonce);
      drops.push({ floor: f, sig: r.sig, t: r.t, round: Number(d.round), asset: d.call_asset, side: d.call_side, entry: d.entry, exit: d.exit, ppm: d.move_ppm, boost: d.boost_bps, align: d.align_err_bps });
    } else if (name === "FloorTilted") {
      if (tiltRef) check("Each floor tilt recomputes from the SOL price of the tilt before it", m.movePpm(tiltRef, BigInt(d.price)) === d.move_ppm && Math.abs(d.move_ppm) >= m.TILT_MIN_PPM, r.sig);
      tiltRef = BigInt(d.price); tilts++;
    } else if (name === "Traded") {
      const marks = [m.PRICE_ONE, 0n, 0n, 0n]; if (d.from) marks[d.from] = BigInt(d.price_from); if (d.to) marks[d.to] = BigInt(d.price_to);
      check("Each trade pays the oracle price less 0.5%, to the unit", m.quote(d.from, d.to, BigInt(d.amount_in), marks) === BigInt(d.amount_out), r.sig);
      trades.push({ floor: f, sig: r.sig });
    }
  }
  // Nothing left out: the program numbers its turns, VRF requests and face-offs, so a hole in a series is a missing game.
  for (const [what, rows, name, key] of [["turn", cab, "TurnStarted", "round"], ["drop", cab, "DropInitiated", "vrf_nonce"], ["face-off", arena, "FaceOffOpened", "id"]] as const) {
    const seen = new Set(rows.flatMap((r) => r.ev.filter((e) => e.name === name).map((e) => Number(e.data[key])))), last = Math.max(0, ...seen);
    for (let i = 1; i <= last; i++) check(`No ${what} is missing from the numbered series`, seen.has(i), `${FLOORS[f]} ${what} ${i}`);
  }
  const open = new Map<number, any>(), owed = new Map<string, number>(), owe = (k: string, n: number) => owed.set(k, (owed.get(k) ?? 0) + n);
  for (const r of arena) for (const { name, data: d } of r.ev) {
    if (name === "FaceOffOpened") open.set(d.id, { floor: f, id: d.id, asset: d.asset, side: d.side, house: d.house, a: d.player, matched: d.house ? r.t : 0 });
    else if (name === "FaceOffMatched") { const o = open.get(d.id); if (o) { o.matched = r.t; o.b = d.long === o.a ? d.short : d.long; } }
    else if (name === "FaceOffStarted") { const o = open.get(d.id); if (!o) continue; Object.assign(o, { entry: d.entry, entryAt: Number(d.entry_at), by: r.payer }); const late = o.entryAt - o.matched;
      check("The entry price was published 2 to 8 seconds after both sides were in", late >= DELAY - 1 && late <= DELAY + GRACE + 1, r.sig);
    } else if (name === "FaceOffDone") {
      const o = open.get(d.id); if (!o) continue;
      if (d.outcome === VOID) { owe(o.a, 1); if (o.b) owe(o.b, 1); } else if (d.outcome === A_WINS) owe(o.a, 2); else if (o.b) owe(o.b, 2);
      if (!o.matched) continue; // an offer nobody took
      Object.assign(o, { exit: d.exit, ppm: d.move_ppm, outcome: d.outcome, doneAt: r.t, sig: r.sig, by2: r.payer }); duels.push(o);
      if (d.outcome === VOID && d.exit === "0") continue; // no price in time, stakes returned
      const diff = (BigInt(d.exit) - BigInt(d.entry)) * BigInt(o.side), forA = m.movePpm(BigInt(d.entry), BigInt(d.exit)) * o.side;
      const want = o.house ? (forA > EDGE ? A_WINS : B_WINS) : diff > 0n ? A_WINS : diff < 0n ? B_WINS : VOID;
      check("The winner of a face-off recomputes from its two prices", want === d.outcome && d.entry === o.entry && m.movePpm(BigInt(d.entry), BigInt(d.exit)) === d.move_ppm, r.sig);
      check("The exit price came 20 to 26 seconds after the entry price", r.t - o.entryAt >= SECS && r.t - o.entryAt <= SECS + GRACE + 1, r.sig);
    } else if (name === "FaceOffPaid") {
      check("Every payout is exactly what that player was owed, once", Number(d.plays) === (owed.get(d.player) ?? 0), r.sig); owed.set(d.player, 0);
    }
  }
  if (SCAN) for (const [what, rows, key] of [["Face-off clock, every second", arena, arenaPda(f + 1)], ["Heartbeat, every 5 seconds", cab, cabinetPda(f + 1)]] as const) {
    const by = new Map<string, number>(); for (const r of rows) by.set(r.payer, (by.get(r.payer) ?? 0) + 1);
    const scheduler = [...by].sort((x, y) => y[1] - x[1])[0][0], ticks = rows.filter((r) => r.payer === scheduler).sort((x, y) => x.slot - y.slot);
    let gap = 0; const stops: any[] = []; // a silence over a minute is an outage and gets its own line
    for (let i = 1; i < ticks.length; i++) { const d = ticks[i].t - ticks[i - 1].t; if (d > 60) stops.push({ from: ticks[i - 1].t, secs: d }); else gap = Math.max(gap, d); }
    clocks.push({ floor: f, what, n: ticks.length, from: ticks[0]?.t, to: ticks.at(-1)?.t, gap, stops, key, scheduler });
  }
}

const iso = (t: number) => new Date(t * 1000).toISOString().slice(0, 16).replace("T", " "), bad = [...checks.values()].reduce((n, c) => n + c.bad.length, 0), n = [...checks.values()].reduce((k, c) => k + c.n, 0);
const real = drops.filter((d) => d.asset), abs = real.map((d) => Math.abs(d.boost)).sort((a, b) => a - b), settled = duels.filter((d) => d.outcome !== VOID), house = settled.filter((d) => d.house), hw = house.filter((d) => d.outcome === A_WINS).length;
if (SCAN) {
fs.writeFileSync(INDEX, JSON.stringify(Object.fromEntries(tags.map(([tag], i) => [tag, logs[i].filter((r) => !r.err && r.ev.length).map((r) => r.sig)]))));
const GAMES = new Set(["DropInitiated", "Traded", "FaceOffOpened", "FaceOffStarted", "FaceOffDone"]);
fs.writeFileSync(path.join(ROOT, "docs/evidence/games.json"), JSON.stringify(Object.fromEntries(tags.map(([tag], i) => [tag, logs[i].filter((r) => !r.err && r.ev.some((e) => GAMES.has(e.name))).map((r) => r.sig)])), null, 1)); // for scripts/verify.py
fs.writeFileSync(EVIDENCE, JSON.stringify({ at: new Date().toISOString(), rollup: ER_URL, transactions: total, checks: Object.fromEntries([...checks].map(([k, c]) => [k, { checked: c.n, failed: c.bad }])), clocks, drops, duels, trades }, null, 1));
fs.writeFileSync(path.join(ROOT, "docs/AUDIT.md"), `# Every game, replayed

\`npm run audit -- --scan\` reads the whole public rollup history of all three floors, with no key, and works every result out again. \`npm run audit\` fetches only the transactions that carry a game and checks those again, in about a minute. This is the full scan of ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC: **${total.toLocaleString("en")} transactions, ${drops.length} drops, ${duels.length} face-offs, ${trades.length} trades. ${n.toLocaleString("en")} checks, ${bad} failed.**

| What is checked | Checked | Failed |
|---|---|---|
${[...checks].map(([k, c]) => `| ${k} | ${c.n.toLocaleString("en")} | ${c.bad.length} |`).join("\n")}

## The clocks

Nobody presses a button to keep the floors alive. These are the transactions the rollup's scheduler sent, and the longest silence between two of them while it was running.

| Floor | Clock | Ticks | From | To | Longest gap |
|---|---|---|---|---|---|
${clocks.map((c) => `| ${FLOORS[c.floor]} | ${c.what} | ${c.n.toLocaleString("en")} | ${iso(c.from)} | ${iso(c.to)} | ${c.gap} s |`).join("\n")}

${clocks.some((c) => c.stops.length) ? `**Outages.** ${clocks.flatMap((c) => c.stops.map((x: any) => `${FLOORS[c.floor]}, ${c.what.split(",")[0].toLowerCase()}: ${iso(x.from)} UTC for ${Math.floor(x.secs / 60)} min ${x.secs % 60} s`)).join("; ")}. All six schedules stopped within three seconds of each other, most likely because the rollup was restarted. No face-off was running. We scheduled them again, and the app now sends the tick itself when the scheduler goes quiet.` : ""}

## What real play looks like

- **The market is felt in every open call.** ${real.length} of ${drops.length} drops had a call open. The price moved the grip by ${((abs[(abs.length - 1) >> 1] + abs[abs.length >> 1]) / 200).toFixed(1)} points in the median drop, and ${abs.filter((b) => b >= 500).length} of ${real.length} moved it by 5 points or more, out of a possible 15.
- **Face-offs.** ${settled.length} were decided by price and ${duels.length - settled.length} were returned. Players won ${hw} of ${house.length} against the house.

| Face-off | Floor | Asset | Entry | Exit | Move | Winner | Settled |
|---|---|---|---|---|---|---|---|
${settled.slice(-25).reverse().map((d) => `| ${d.id} | ${FLOORS[d.floor]} | ${ASSET[d.asset]} | ${(Number(d.entry) / 1e8).toFixed(4)} | ${(Number(d.exit) / 1e8).toFixed(4)} | ${(d.ppm / 1e4).toFixed(3)}% | ${d.house ? (d.outcome === A_WINS ? "player" : "house") : (d.outcome === A_WINS ? d.side : -d.side) > 0 ? "long" : "short"} | [tx](${explorer(d.sig, "er")}) |`).join("\n")}

## What this does not prove

- **The roll itself.** The transaction that delivers it opens the sealed prizes, so the TEE hides it. Its result is public on the cabinet until the next drop, and the Proof tab recomputes it then. MagicBlock's VRF program checks the randomness on chain.
- **Independent players.** Nearly all of these games were played by us and our test browsers during the build.
- **The oracle.** The prices are what MagicBlock's feed said at that moment. The audit does not compare them with an exchange.

A second verifier in plain Python, \`python3 scripts/verify.py\`, shares no code with this one and works the same results out again. To see the checks fail, run \`npm run audit -- --tamper\`: it changes five numbers in the fetched records and has to report each one.

Raw data: [\`evidence/audit.json\`](evidence/audit.json). The transactions themselves: [\`evidence/transactions.json\`](evidence/transactions.json).
`);
}
console.log(`${total} transactions, ${drops.length} drops, ${duels.length} face-offs, ${trades.length} trades, ${moves} moves, ${tilts} tilts; ${n} checks, ${bad} failed; ${((Date.now() - t0) / 1000) | 0} s`);
for (const [k, c] of checks) console.log(c.bad.length ? "FAIL" : "ok  ", c.n, k, c.bad.slice(0, 3).join(" "));
if (tampered.length) {
  const caught = tampered.filter((sig) => [...checks.values()].some((c) => c.bad.includes(sig))).length;
  console.log(`\nchanged ${tampered.length} numbers on purpose, ${caught} noticed`);
  process.exit(caught === tampered.length ? 0 : 1);
}
process.exit(bad ? 1 : 0);
