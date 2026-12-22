// Every measured figure in the README has to equal the one in its saved run. Offline.
//   npx tsx tests/figures.test.ts            check
//   npx tsx tests/figures.test.ts --write    put the saved figures into the README
import assert from "assert";
import { readFileSync, writeFileSync } from "fs";
const at = (p: string) => new URL(`../${p}`, import.meta.url), file = (p: string) => readFileSync(at(p), "utf8"), num = (x: number) => x.toLocaleString("en"), pct = (x: number) => `${(100 * x).toFixed(1)}%`;
let readme = file("README.md");
const audit = JSON.parse(file("docs/evidence/audit.json")), odds = file("docs/ODDS.md"), WRITE = process.argv.includes("--write");
const { lifts, drops, duels, trades, clocks } = audit;
assert(Object.values(audit.checks).every((c: any) => c.checked > 0 && c.failed.length === 0), "the saved audit has a failed or an empty check");

/** `text` is the sentence as it has to be. Every number in it may differ in an older README, and nothing else may. */
function figure(what: string, text: string) {
  const old = new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\d[\d,]*(\\\.\d+)?/g, "[\\d,.]*\\d"));
  if (WRITE) { assert(old.test(readme), `no sentence for ${what}: "${text}"`); readme = readme.replace(old, () => text); }
  assert(readme.includes(text), `README is out of date on ${what}: expected "${text}"`);
}
figure("the audit", `**${lifts.length} lifts with ${num(lifts.reduce((n: number, l: any) => n + l.steps, 0))} price steps, ${drops.length} older drops, ${duels.length} face-offs and ${trades.length} trades** all match, out of ${num(audit.transactions)} transactions read`);
const mean = (f: (l: any) => number) => lifts.reduce((n: number, l: any) => n + f(l), 0) / lifts.length;
const won = lifts.filter((l: any) => l.grip === 1e6).length, fell = lifts.filter((l: any) => l.grip === 0).length;
figure("the live odds", `${lifts.length} lifts, ${pct(mean((l) => l.start / 1e4))} average start: ${won} reached 100% (${pct(won / lifts.length)}), ${fell} fell to 0%, ${lifts.length - won - fell} ran out of time`);
assert(lifts.every((l: any) => l.by.length === 1), "a lift got prices from two senders");
figure("who brought the prices", `None of the ${lifts.length} lifts in the audit had a price from another sender`);
const against = lifts.filter((l: any) => (l.grip === 1e6 || l.grip === 0) && (Number(l.exit) > Number(l.entry)) === (l.side > 0) !== (l.grip > 0)).length;
figure("late moves", `In ${against} of the ${lifts.length} live lifts so far`);
const ticks = clocks.filter((c: any) => /^(Face-off|Lift)/.test(c.what));
figure("the clocks", `${num(ticks.reduce((n: number, c: any) => n + c.n, 0))} lift and face-off ticks, never more than ${Math.max(...ticks.map((c: any) => c.gap))} seconds apart while they ran`);

const row = (name: string) => odds.split("\n").find((l) => l.startsWith(`| ${name} |`))!.split("|").slice(2, -1).map((x) => x.trim()), span = (r: string[]) => { const v = r.slice(0, 3).map(parseFloat); return `${Math.min(...v).toFixed(1)}% to ${Math.max(...v).toFixed(1)}%`; };
figure("the size of the odds run", `${/short: ([\d,]+) lifts per row/.exec(odds)![1]} lifts per row`);
figure("the odds", `a 50% start wins ${row("50%")[0]}, a 35% start ${span(row("35%"))}, an 80% start ${span(row("80%"))}`);
figure("following the market", `won ${span([...row("Follow the move"), ...row("Go against it")].map(String).sort((a, b) => parseFloat(a) - parseFloat(b)).filter((_, i, a) => i === 0 || i === a.length - 1))} from an even start`);
const good = row("Good, 15% off centre");
figure("the return", `returns ${good[1]} of the price of a play on an open capsule and ${good[2]} on a sealed one`);
const lat = [...file("docs/LATENCY.md").matchAll(/^\| (?:MagicBlock|Solana)[^|]*\| \d+ \| [\d,]+ ms \| ([\d,]+) ms \|/gm)].map((m) => Number(m[1].replace(",", "")));
figure("latency", `${num(lat[0])} ms in the median against ${num(lat[1])} ms on Solana devnet`);
const passed = (doc: string) => /(\d+) passed, 0 failed/.exec(file(`docs/${doc}.md`))![1];
figure("the devnet checks", `[${passed("INVARIANTS")} security checks](docs/INVARIANTS.md) and [${passed("FACEOFFS")} face-off checks](docs/FACEOFFS.md)`);
assert(passed("FORGED") === "5", "docs/FORGED.md");
if (WRITE) writeFileSync(at("README.md"), readme);
console.log("README figures match their saved runs");
