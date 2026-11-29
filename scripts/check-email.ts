// Run: npx tsx scripts/check-email.ts
// Checks the alert email text from docs/superpowers/specs/2026-11-30-room-temp-monitor-design.md
import assert from "node:assert"
import { alertEmail } from "../lib/email"

const at = new Date("2026-11-30T07:05:00Z")
const e = alertEmail({ direction: "high", temperature: 31.2, limit: 30, at }, "Asia/Jakarta")
assert.equal(e.subject, "Room temperature above 30°C: 31.2°C")
assert.match(e.text, /14:05/)          // formatted in ALERT_TIMEZONE, not UTC
assert.match(e.text, /30°C/)
const low = alertEmail({ direction: "low", temperature: 17.5, limit: 18, at }, "UTC")
assert.equal(low.subject, "Room temperature below 18°C: 17.5°C")
assert.match(low.text, /07:05/)
// A typo in ALERT_TIMEZONE must not stop the alert: fall back to UTC.
assert.match(alertEmail({ direction: "low", temperature: 17.5, limit: 18, at }, "Not/AZone").text, /07:05/)
