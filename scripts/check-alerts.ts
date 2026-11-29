// Run: npx tsx scripts/check-alerts.ts
// Checks the alert rules from docs/superpowers/specs/2026-11-30-room-temp-monitor-design.md
import assert from "node:assert"
import { nextAlertState } from "../lib/alerts"

const L = { low: 18, high: 30 }
assert.equal(nextAlertState("normal", 30, L), "normal")      // equal to a limit is inside
assert.equal(nextAlertState("normal", 30.1, L), "high")
assert.equal(nextAlertState("normal", 17.9, L), "low")
assert.equal(nextAlertState("high", 29.9, L), "high")        // wobble: inside the buffer
assert.equal(nextAlertState("high", 30.5, L), "high")
assert.equal(nextAlertState("high", 29.5, L), "normal")      // exactly high − 0.5 resets
assert.equal(nextAlertState("low", 18.4, L), "low")
assert.equal(nextAlertState("low", 18.5, L), "normal")
assert.equal(nextAlertState("high", 10, L), "low")           // straight across is a new crossing
assert.equal(nextAlertState("low", 35, L), "high")
assert.equal(nextAlertState("high", 31, { low: 18, high: 35 }), "normal") // limit raised mid-alert
assert.equal(nextAlertState("normal", 31, { low: 18, high: 35 }), "normal")
