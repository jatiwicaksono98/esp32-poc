import { and, eq } from "drizzle-orm"
import { db } from "@/db"
import { alerts, readings, settings } from "@/db/schema"
import { nextAlertState, type AlertState } from "@/lib/alerts"
import { sendAlertEmail } from "@/lib/email"

// The single settings row, created with the default limits (18/30) on first use.
// ponytail: one extra insert per call; fine at one reading a minute.
export async function getSettings(): Promise<{ lowLimit: number; highLimit: number; alertState: AlertState }> {
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing()
  const [row] = await db
    .select({ lowLimit: settings.lowLimit, highLimit: settings.highLimit, alertState: settings.alertState })
    .from(settings)
    .where(eq(settings.id, 1))
  return row
}

// What the device gets back: the alert state after its reading and the current limits, so it
// can show the alert and apply the same rule itself when it's offline.
export type DeviceReply = { alert: AlertState; low: number; high: number }

export async function recordReading(temperature: number): Promise<DeviceReply> {
  await db.insert(readings).values({ temperature })

  const s = await getSettings()
  const next = nextAlertState(s.alertState, temperature, { low: s.lowLimit, high: s.highLimit })
  const reply: DeviceReply = { alert: next, low: s.lowLimit, high: s.highLimit }
  if (next === s.alertState) return reply

  // Compare-and-swap on the old state: when two readings race, only one moves the state,
  // so only one sends the email.
  const won = await db
    .update(settings)
    .set({ alertState: next })
    .where(and(eq(settings.id, 1), eq(settings.alertState, s.alertState)))
    .returning({ id: settings.id })
  if (won.length === 0 || next === "normal") return reply

  const limit = next === "high" ? s.highLimit : s.lowLimit
  const [alert] = await db
    .insert(alerts)
    .values({ direction: next, temperature, limitValue: limit })
    .returning({ id: alerts.id, createdAt: alerts.createdAt })
  if (await sendAlertEmail({ direction: next, temperature, limit, at: alert.createdAt })) {
    await db.update(alerts).set({ emailSent: true }).where(eq(alerts.id, alert.id))
  }
  return reply
}
