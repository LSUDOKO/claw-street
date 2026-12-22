// Every measured figure in the README has to equal the one in its saved run. Offline. Run: npx tsx tests/figures.test.ts
import assert from "assert";
import { readFileSync } from "fs";
const file = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8"), num = (x: number) => x.toLocaleString("en");
const readme = file("README.md"), audit = JSON.parse(file("docs/evidence/audit.json")), rounds = file("docs/ROUNDS.md"), ev = file("docs/EV.md");
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };
const has = (what: string, text: string, where = readme) => assert(where.includes(text), `README is out of date on ${what}: expected "${text}"`);

const { drops, duels, trades, clocks } = audit;
assert(Object.values(audit.checks).every((c: any) => c.checked > 0 && c.failed.length === 0), "the saved audit has a failed or an empty check");
has("the audit", `**${drops.length} of ${drops.length} drops, ${duels.length} of ${duels.length} face-offs and ${trades.length} of ${trades.length} trades** match, out of ${num(audit.transactions)} transactions`);
const calls = drops.filter((d: any) => d.asset).map((d: any) => Math.abs(d.boost));
has("calls", `Across all ${calls.length} calls in the audit, the price moved the grip by ${(median(calls) / 100).toFixed(1)} points in the median drop, and by 5 points or more in ${calls.filter((b: number) => b >= 500).length} of them`);
const tick = clocks.filter((c: any) => c.what.startsWith("Face-off"));
has("the clock", `${num(tick.reduce((n: number, c: any) => n + c.n, 0))} face-off ticks from the rollup's scheduler, never more than ${Math.max(...tick.map((c: any) => c.gap))} seconds apart while it ran`);
const house = duels.filter((d: any) => d.house), won = house.filter((d: any) => d.outcome === 1).length;
has("house matches", `In our ${house.length} real matches players won ${won}.`);
has("face-off count", `In all ${duels.length} matches so far`);
const vrf = [...rounds.matchAll(/VRF result seen after (\d+) ms/g)].map((m) => Number(m[1]));
has("the roll", `${median(vrf)} ms in the median of ${vrf.length} timed rounds, ${Math.min(...vrf)} at best and ${num(Math.max(...vrf))} at worst`);
const row = (p: string) => ev.split("\n").filter((l) => l.startsWith(`| ${p} |`)).map((l) => l.split("|")[2].trim());
const [alone, right] = [row("Skilled aim, no call"), row("Skilled aim, always-right call")];
has("the simulation", `lifts grabs from ${alone[0]} to ${right[0]}, and in the Pit from ${alone[1]} to ${right[1]}`);
const lat = [...file("docs/LATENCY.md").matchAll(/^\| (?:MagicBlock|Solana)[^|]*\| \d+ \| [\d,]+ ms \| ([\d,]+) ms \|/gm)].map((m) => Number(m[1].replace(",", "")));
has("latency", `${num(lat[0])} ms in the median, against ${num(lat[1])} ms for an empty transfer on Solana devnet`);
for (const [doc, n] of [["INVARIANTS", 30], ["FACEOFFS", 16], ["FORGED", 5]] as const) has(`docs/${doc}.md`, `${n} passed, 0 failed`, file(`docs/${doc}.md`));
console.log("README figures match their saved runs");
