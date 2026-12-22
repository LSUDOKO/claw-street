// Fixed vectors from the Rust unit tests in math.rs and market.rs. Run: npm test
import assert from "node:assert/strict";
import * as m from "./math.ts";
const SOL = 5_669_662_500n;
assert.equal(m.distance(0, 0, 1000, 1000), 1414);
assert.equal(m.alignErrBps(59, 60), 9833);
assert.equal(m.gripBps(5000, 8500, 2500), 5500);
assert.deepEqual([m.outcome(10000, 8500, 0), m.outcome(0, 8500, 8499), m.outcome(0, 8500, 8500)], [m.MISS, m.HELD, m.SLIP]);
assert.equal(m.unitsToUsd(1, 1_000_000_000n, SOL), 56_696_625n);
assert.equal(m.usdToUnits(1, 1n, 0n), 0n);
assert.deepEqual([m.boostBps(1, 100), m.boostBps(-1, 100), m.boostBps(1, 1e6), m.boostBps(-1, 1e6)], [300, -300, 1500, -1500]);
assert.equal(m.movePpm(0n, SOL), 0);
assert.equal(m.movePpm(1_000_000n, 999_999n), -1);
assert.deepEqual([m.boostedGrip(9000, 1500), m.boostedGrip(1000, -1500), m.boostedGrip(5000, 0)], [9500, 500, 5000]);
assert.equal(m.afterSpread(1_000_000n), 995_000n);
assert.deepEqual([m.callVerdict(8000, 7500, 9040), m.callVerdict(7000, 7500, 6000), m.callVerdict(1180, 7500, 9040)], [1, -1, 0]);
console.log("math ok");
