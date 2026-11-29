// Operating range of common ESP32 temperature sensors; anything outside is a sensor error.
export const TEMP_MIN = -40
export const TEMP_MAX = 85

const inRange = (n: number) => Number.isFinite(n) && n >= TEMP_MIN && n <= TEMP_MAX

// The device body: {"temperature": 24.5}. Only a JSON number counts; "24.5" is refused so a
// firmware bug shows up as a 400 instead of being silently coerced.
export function parseReading(body: unknown): { temperature: number } | { error: string } {
  const t = (body as { temperature?: unknown } | null)?.temperature
  if (typeof t !== "number" || !inRange(t)) {
    return { error: `temperature must be a number between ${TEMP_MIN} and ${TEMP_MAX}` }
  }
  return { temperature: t }
}

// From the limits form (strings) or code (numbers).
export function parseLimits(low: unknown, high: unknown): { low: number; high: number } | { error: string } {
  const num = (v: unknown) => {
    if (typeof v === "number") return v
    if (typeof v !== "string" || v.trim() === "") return NaN // Number("") is 0
    return Number(v.trim())
  }
  const lo = num(low)
  const hi = num(high)
  if (!inRange(lo) || !inRange(hi)) return { error: `Limits must be numbers between ${TEMP_MIN} and ${TEMP_MAX}.` }
  if (lo >= hi) return { error: "Low must be below high." }
  return { low: lo, high: hi }
}

export type Range = "24h" | "7d" | "30d"

// Readings are averaged into buckets so the chart gets a few hundred points at most.
export const RANGES: Record<Range, { hours: number; bucketMinutes: number }> = {
  "24h": { hours: 24, bucketMinutes: 5 },
  "7d": { hours: 168, bucketMinutes: 30 },
  "30d": { hours: 720, bucketMinutes: 120 },
}

export function parseRange(v: unknown): Range {
  return typeof v === "string" && Object.hasOwn(RANGES, v) ? (v as Range) : "24h"
}
