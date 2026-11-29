import { randomBytes, scrypt, timingSafeEqual } from "crypto"
import { promisify } from "util"

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, keylen: number) => Promise<Buffer>
const KEY_LEN = 64

// Format: scrypt:<salt hex>:<key hex>. Colons, not "$", because dotenv expands "$" in .env files.
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scryptAsync(pw, salt, KEY_LEN)
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`
}

// Never throws; a malformed stored hash just fails to match.
export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const m = /^scrypt:([0-9a-f]{32}):([0-9a-f]{128})$/.exec(stored)
  if (!m) return false
  const key = await scryptAsync(pw, Buffer.from(m[1], "hex"), KEY_LEN)
  return timingSafeEqual(key, Buffer.from(m[2], "hex"))
}
