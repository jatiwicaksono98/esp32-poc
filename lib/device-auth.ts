import { createHash, timingSafeEqual } from "crypto"

// Hashing first gives equal-length buffers, so timingSafeEqual never leaks the key's length.
const sha = (s: string) => createHash("sha256").update(s).digest()

export function isDeviceAuthorized(req: Request): boolean {
  const key = process.env.DEVICE_KEY
  if (!key) return false
  return timingSafeEqual(sha(req.headers.get("authorization") ?? ""), sha(`Bearer ${key}`))
}
