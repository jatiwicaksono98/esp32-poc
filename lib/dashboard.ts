import { desc, sql } from "drizzle-orm"
import { db } from "@/db"
import { alerts, readings } from "@/db/schema"
import { RANGES, type Range } from "@/lib/readings"

export async function getLatestReading(): Promise<{ temperature: number; receivedAt: Date } | null> {
  const [row] = await db
    .select({ temperature: readings.temperature, receivedAt: readings.receivedAt })
    .from(readings)
    .orderBy(desc(readings.receivedAt))
    .limit(1)
  return row ?? null
}

// Averaged into buckets so even 30 days is a few hundred points.
export async function getChart(range: Range): Promise<{ t: string; temperature: number }[]> {
  const { hours, bucketMinutes } = RANGES[range]
  // Inlined, not a parameter: select and group by must be the identical expression for Postgres.
  // Safe because bucketMinutes only ever comes from the RANGES constant.
  const bucket = sql`date_bin(interval '${sql.raw(String(bucketMinutes))} minutes', ${readings.receivedAt}, timestamptz '2000-01-01')`
  const rows = await db
    .select({ t: sql<string>`${bucket}`, temperature: sql<number>`round(avg(${readings.temperature})::numeric, 2)::float8` })
    .from(readings)
    .where(sql`${readings.receivedAt} > now() - make_interval(hours => ${hours})`)
    .groupBy(bucket)
    .orderBy(bucket)
  return rows.map((r) => ({ t: new Date(r.t).toISOString(), temperature: r.temperature }))
}

export async function getRecentAlerts(limit = 10) {
  return db.select().from(alerts).orderBy(desc(alerts.createdAt)).limit(limit)
}
