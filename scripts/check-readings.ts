// Run: npx tsx scripts/check-readings.ts
// Checks reading/limit validation from docs/superpowers/specs/2026-11-30-room-temp-monitor-design.md
import assert from "node:assert"
import { parseLimits, parseRange, parseReading } from "../lib/readings"

assert.deepEqual(parseReading({ temperature: 24.5 }), { temperature: 24.5 })
assert.deepEqual(parseReading({ temperature: -40 }), { temperature: -40 })
assert.deepEqual(parseReading({ temperature: 85 }), { temperature: 85 })
for (const bad of [null, undefined, "24.5", [], {}, { temperature: "24.5" }, { temperature: null },
                   { temperature: NaN }, { temperature: Infinity }, { temperature: -40.1 }, { temperature: 85.1 }])
  assert.ok("error" in parseReading(bad), JSON.stringify(bad))

assert.deepEqual(parseLimits("18", "30"), { low: 18, high: 30 })
assert.deepEqual(parseLimits(" 17.5 ", "29"), { low: 17.5, high: 29 })
for (const [lo, hi] of [["30", "18"], ["20", "20"], ["", "30"], ["abc", "30"], ["18", null], ["-50", "30"], ["18", "90"]])
  assert.ok("error" in parseLimits(lo, hi), `${lo}/${hi}`)
assert.deepEqual(parseLimits("30", "18"), { error: "Low must be below high." })

assert.equal(parseRange("7d"), "7d")
assert.equal(parseRange("1y"), "24h")
assert.equal(parseRange(undefined), "24h")
assert.equal(parseRange("toString"), "24h") // inherited keys are not ranges
