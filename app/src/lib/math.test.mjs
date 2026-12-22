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
assert.equal(m.movePpm(0n, SOL), 0);
assert.equal(m.movePpm(1_000_000n, 999_999n), -1);
assert.equal(m.afterSpread(1_000_000n), 995_000n);
console.log("math ok");
