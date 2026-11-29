// Run: npm run db:seed
// Fills an empty database with 30 days of fake readings (every 5 minutes, a daily swing
// between about 21 and 31 °C) so the graph can be checked before the ESP32 exists.
import { count } from "drizzle-orm"
import { db } from "./index"
import { readings, settings } from "./schema"

async function main() {
  const [{ n }] = await db.select({ n: count() }).from(readings)
  if (n > 0) {
    console.error(`Refusing to seed: readings already has ${n} rows. Seed only an empty database.`)
    process.exit(1)
  }
  await db.insert(settings).values({ id: 1 }).onConflictDoNothing()

  const STEP = 5 * 60_000
  const now = Date.now()
  const rows: { temperature: number; receivedAt: Date }[] = []
  for (let t = now - 30 * 24 * 3600_000; t <= now; t += STEP) {
    const dayFraction = (t % 86_400_000) / 86_400_000
    const temp = 26 + 5 * Math.sin(2 * Math.PI * (dayFraction - 0.25)) + (Math.random() - 0.5) * 0.6
    rows.push({ temperature: Math.round(temp * 10) / 10, receivedAt: new Date(t) })
  }
  for (let i = 0; i < rows.length; i += 1000) await db.insert(readings).values(rows.slice(i, i + 1000))
  console.log(`Seeded ${rows.length} readings.`)
}
main()
