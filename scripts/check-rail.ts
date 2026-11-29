// Run: npx tsx scripts/check-rail.ts
// The range rail's scale runs from 5 °C below low to 5 °C above high; positions are % from the bottom.
import assert from "node:assert"
import { railScale } from "../lib/rail"

const r = railScale(18, 30)
assert.deepEqual([r.min, r.max], [13, 35])
assert.equal(r.pct(13), 0)
assert.equal(r.pct(35), 100)
assert.equal(r.pct(24), 50)
assert.equal(r.pct(-40), 0)     // off-scale readings pin to the ends, never overflow the rail
assert.equal(r.pct(85), 100)
assert.equal(r.pct(18), (5 / 22) * 100)
