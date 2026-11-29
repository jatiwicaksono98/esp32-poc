// Run: npx tsx scripts/check-client-key.ts
// Lockout key: IPv4 as-is; IPv6 by /64, since one host usually controls a whole /64.
import assert from "node:assert"
import { lockoutKey } from "../lib/login-limit-key"

assert.equal(lockoutKey("203.0.113.9"), "203.0.113.9")
assert.equal(lockoutKey("203.0.113.9, 10.0.0.1"), "203.0.113.9")             // first x-forwarded-for entry
assert.equal(lockoutKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd"), "2001:db8:1:2::/64")
assert.equal(lockoutKey("2001:db8:1:2:1111:2222:3333:4444"), "2001:db8:1:2::/64") // same /64, same key
assert.equal(lockoutKey("2001:DB8:1:2::1"), "2001:db8:1:2::/64")             // case, compressed form
assert.equal(lockoutKey("2001:db8::1"), "2001:db8:0:0::/64")                  // :: inside the first 4 groups
assert.equal(lockoutKey("::1"), "0:0:0:0::/64")
assert.equal(lockoutKey("::ffff:203.0.113.9"), "203.0.113.9")                  // IPv4-mapped
assert.equal(lockoutKey(null), "unknown")
assert.equal(lockoutKey(""), "unknown")
