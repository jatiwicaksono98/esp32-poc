// Run: npx tsx scripts/check-password.ts
// Checks password hashing from docs/superpowers/specs/2026-11-30-room-temp-monitor-design.md
import assert from "node:assert"
import { hashPassword, verifyPassword } from "../lib/password"

async function main() {
  const h = await hashPassword("correct horse")
  assert.match(h, /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/)
  assert.equal(await verifyPassword("correct horse", h), true)
  assert.equal(await verifyPassword("correct hors", h), false)
  assert.notEqual(await hashPassword("correct horse"), h)          // random salt
  for (const bad of ["", "scrypt", "scrypt:zz:zz", "bcrypt:aa:bb", h + "00"])
    assert.equal(await verifyPassword("correct horse", bad), false, bad)
}
main().catch((e) => { console.error(e); process.exit(1) })
