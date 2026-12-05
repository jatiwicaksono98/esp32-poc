// Run: npx tsx scripts/check-commands.ts
import assert from "node:assert"
import { COMMAND_TTL_MS, MAX_COMMANDS_PER_POLL, freshCommands } from "../lib/commands"

const now = Date.parse("2026-12-06T10:00:00Z")
const ago = (ms: number) => new Date(now - ms)

assert.deepEqual(freshCommands([], now), [])
assert.deepEqual(freshCommands([{ command: "chirp", createdAt: ago(1000) }], now), ["chirp"])
assert.deepEqual(freshCommands([{ command: "chirp", createdAt: ago(COMMAND_TTL_MS) }], now), ["chirp"]) // exactly the TTL still counts
assert.deepEqual(freshCommands([{ command: "chirp", createdAt: ago(COMMAND_TTL_MS + 1) }], now), [])   // stale
const taps = (n: number) => Array.from({ length: n }, (_, i) => ({ command: "chirp" as const, createdAt: ago((i + 1) * 100) }))
assert.deepEqual(freshCommands(taps(3), now), ["chirp", "chirp", "chirp"]) // three taps: three chirps
assert.equal(freshCommands(taps(20), now).length, MAX_COMMANDS_PER_POLL)  // spam is capped per poll
console.log("check-commands: ok")
