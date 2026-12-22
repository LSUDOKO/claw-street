// Same fixed vectors as the Rust unit tests in math.rs and market.rs. Run: npx tsx scripts/lib/math.test.ts
import assert from "assert";
import * as m from "./math.ts";
const rnd = (pairs: [number, number][]) => { const r = new Uint8Array(32); for (const [i, b] of pairs) r[i] = b; return r; };
assert.equal(m.isqrt(18446744073709551615n), 4294967295n);
for (let n = 0n; n < 2000n; n++) { const s = m.isqrt(n); assert(s * s <= n && (s + 1n) * (s + 1n) > n); }
assert.equal(m.distance(0, 0, 3, 4), 5); assert.equal(m.distance(0, 0, 1000, 1000), 1414);
assert.equal(m.alignErrBps(30, 60), 5000); assert.equal(m.alignErrBps(59, 60), 9833); assert.equal(m.alignErrBps(60, 60), 10000); assert.equal(m.alignErrBps(5, 0), 10000);
assert.equal(m.gripBps(0, 8500, 2500), 8500); assert.equal(m.gripBps(10000, 8500, 2500), 2500); assert.equal(m.gripBps(5000, 8500, 2500), 5500); assert.equal(m.gripBps(5000, 2000, 3000), 2000);
assert.equal(m.rollBps(rnd([[0, 0xff], [1, 0xff]])), 9999); assert.equal(m.rollBps(rnd([[0, 0x10], [1, 0x27]])), 1525);
assert.equal(m.outcome(10000, 8500, 0), m.MISS); assert.equal(m.outcome(0, 8500, 8499), m.HELD); assert.equal(m.outcome(0, 8500, 8500), m.SLIP);
const r = rnd([[0, 0x88], [1, 0x13], [2, 0x34], [3, 0x12]]);
assert.equal(m.distance(500, 500, 518, 524), 30); assert.equal(m.rollBps(r), 762); assert.equal(m.slipFracBps(r), 1500 + (0x1234 % 5000));
assert.deepEqual(m.slipTowardChute(100, 100, 5000), [500, 500]); assert.deepEqual(m.slipTowardChute(300, 200, 0), [300, 200]);
const [ax, az] = m.slipTowardChute(900, 900, 1500); assert.equal(m.distance(ax, az, 900, 900), 90);
assert.deepEqual(m.applyMove(500, 500, 1000, -1000), [580, 420]); assert.deepEqual(m.applyMove(990, 5, 80, -80), [1000, 0]);
assert.equal(m.nudgeOffset(0), -40); assert.equal(m.nudgeOffset(40), 0); assert.equal(m.nudgeOffset(80), 40);
const g = (x: number, z: number, active: boolean) => ({ x, z, radius: 60, active });
assert.deepEqual(m.nearest([g(0, 0, false), g(100, 100, true), g(300, 300, true), g(100, 100, true)], 110, 110), [1, 14]);
assert.deepEqual(m.nudgeTargets([g(100, 100, true), g(150, 100, true), g(120, 100, true), g(900, 900, true)], 120, 100), [0, 1]);
const SOL = 5_669_662_500n;
assert.equal(m.unitsToUsd(1, 1_000_000_000n, SOL), 56_696_625n);
for (const [i, p] of [[0, m.PRICE_ONE], [1, SOL], [2, 4_478_303_374_793n], [3, 145_556_595_515n]] as [number, bigint][])
  for (const usd of [350_000n, 950_000n, 20_000_000n]) { const back = m.unitsToUsd(i, m.usdToUnits(i, usd, p), p); assert(back <= usd && usd - back < 1000n); }
assert.equal(m.boostBps(1, 100), 300); assert.equal(m.boostBps(-1, 100), -300); assert.equal(m.boostBps(0, 1e5), 0); assert.equal(m.boostBps(1, 2 ** 31 - 1), 1500);
assert.equal(m.movePpm(0n, SOL), 0); assert.equal(m.boostedGrip(9000, 1500), 9500); assert.equal(m.boostedGrip(1000, -1500), 500);
assert.equal(m.tiltStep(299), 0); assert.equal(m.tiltStep(300), 12); assert.equal(m.tiltStep(-300), -12); assert.equal(m.tiltStep(1e6), 40);
const lift = (t: number, side = 1, grip = 500_000) => m.liftStep(grip, side, 1_000_000_000n, 1_000_020_000n, t);
assert.deepEqual([lift(0), lift(0, -1), lift(10), lift(19), lift(30)], [516_666, 483_334, 533_333, 833_333, 833_333]);
assert.equal(lift(30, 1, 800_000), m.LIFT_FULL); assert.equal(lift(30, -1, 800_000), 600_000); // a step is capped by the nearer end
assert.equal(lift(0, -1, 20_000), 0); assert.equal(m.liftStep(500_000, 1, 0n, SOL, 0), 500_000);
const marks = [m.PRICE_ONE, SOL, 1n, 1n], back = m.quote(0, 1, m.quote(1, 0, 10n ** 9n, marks), marks);
assert(back < 10n ** 9n && back > 98n * 10n ** 7n);
console.log("math.ts port: all vectors match math.rs and market.rs");
