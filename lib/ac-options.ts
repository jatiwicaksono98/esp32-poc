// The AC choices and form parsing. Pure (no database), so the dashboard's browser code can use it too.

export const AC_MODES = ["cool", "dry", "fan", "auto"] as const
export type AcMode = (typeof AC_MODES)[number]
export type AcSetting = { power: boolean; mode: AcMode; temperature: number; fan: number }

// The owner's Daikin (remote ARC433A26, IR protocol DAIKIN216) takes 18–32 °C and fan 1–5 or auto.
export const AC_TEMP = { min: 18, max: 32 } as const
export const AC_FAN_AUTO = 0
export const AC_FAN_MAX = 5

// Pure: the dashboard form → a setting, or what's wrong with it.
export function parseAcForm(power: unknown, mode: unknown, temperature: unknown, fan: unknown): AcSetting | { error: string } {
  if (power !== "on" && power !== "off") return { error: "Choose on or off" }
  if (typeof mode !== "string" || !(AC_MODES as readonly string[]).includes(mode)) return { error: "Unknown mode" }
  const t = Number(temperature)
  if (!Number.isInteger(t) || t < AC_TEMP.min || t > AC_TEMP.max) {
    return { error: `Temperature must be a whole number from ${AC_TEMP.min} to ${AC_TEMP.max} °C` }
  }
  const f = Number(fan)
  if (!Number.isInteger(f) || f < AC_FAN_AUTO || f > AC_FAN_MAX) return { error: "Fan must be auto or 1–5" }
  return { power: power === "on", mode: mode as AcMode, temperature: t, fan: f }
}

// Pure: the device's report body → the version it applied, if it sent one.
export function parseAcApplied(body: unknown): number | null {
  if (typeof body !== "object" || body === null || !("acApplied" in body)) return null
  const v = (body as { acApplied: unknown }).acApplied
  return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null
}
