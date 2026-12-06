// Run: npx tsx scripts/check-ac.ts
import assert from "node:assert"
import { parseAcApplied, parseAcForm } from "../lib/ac-options"

assert.deepEqual(parseAcForm("on", "cool", "22", "5"), { power: true, mode: "cool", temperature: 22, fan: 5 })
assert.deepEqual(parseAcForm("off", "dry", "18", "0"), { power: false, mode: "dry", temperature: 18, fan: 0 })
assert.ok("error" in parseAcForm("maybe", "cool", "22", "5"))
assert.ok("error" in parseAcForm("on", "heat", "22", "5"))   // not offered
assert.ok("error" in parseAcForm("on", "cool", "17", "5"))   // below the remote's range
assert.ok("error" in parseAcForm("on", "cool", "33", "5"))
assert.ok("error" in parseAcForm("on", "cool", "22.5", "5")) // whole degrees only
assert.ok("error" in parseAcForm("on", "cool", "22", "6"))
assert.ok("error" in parseAcForm("on", "cool", null, "5"))

assert.equal(parseAcApplied({ acApplied: 7 }), 7)
assert.equal(parseAcApplied({ acApplied: 0 }), 0)
assert.equal(parseAcApplied({ acApplied: -1 }), null)
assert.equal(parseAcApplied({ acApplied: "7" }), null)
assert.equal(parseAcApplied({ acApplied: 1.5 }), null)
assert.equal(parseAcApplied({}), null)
assert.equal(parseAcApplied(null), null)
console.log("check-ac: ok")
