// Run: npx tsx scripts/check-commands.ts
import assert from "node:assert"
import { COMMAND_TTL_MS, freshCommands } from "../lib/commands"

const now = Date.parse("2026-12-06T10:00:00Z")
const ago = (ms: number) => new Date(now - ms)

assert.deepEqual(freshCommands([], now), [])
assert.deepEqual(freshCommands([{ command: "chirp", createdAt: ago(1000) }], now), ["chirp"])
assert.deepEqual(freshCommands([{ command: "chirp", createdAt: ago(COMMAND_TTL_MS) }], now), ["chirp"]) // exactly the TTL still counts
assert.deepEqual(freshCommands([{ command: "chirp", createdAt: ago(COMMAND_TTL_MS + 1) }], now), [])   // stale
assert.deepEqual(
  freshCommands([1, 2, 3].map((s) => ({ command: "chirp" as const, createdAt: ago(s * 1000) })), now),
  ["chirp"], // repeated taps: one chirp
)
console.log("check-commands: ok")
