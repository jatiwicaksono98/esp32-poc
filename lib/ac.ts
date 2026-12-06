import { and, eq, gte, lt, sql } from "drizzle-orm"
import { db } from "@/db"
import { acState } from "@/db/schema"
import type { AcSetting } from "@/lib/ac-options"

export type AcStatus = AcSetting & { version: number; appliedVersion: number; updatedAt: Date; appliedAt: Date | null }

export async function getAc(): Promise<AcStatus> {
  const read = () => db.select().from(acState).where(eq(acState.id, 1))
  let [row] = await read()
  if (!row) {
    await db.insert(acState).values({ id: 1 }).onConflictDoNothing()
    ;[row] = await read()
  }
  return row
}

// Saves a new wanted setting. The version bump is what tells the device to send it.
export async function setAc(s: AcSetting) {
  await getAc() // makes sure the row exists
  await db
    .update(acState)
    .set({ ...s, version: sql`${acState.version} + 1`, updatedAt: new Date() })
    .where(eq(acState.id, 1))
}

// The device reports the version it sent to the AC. Only moves forward, and never past what exists.
export async function markAcApplied(version: number) {
  await db
    .update(acState)
    .set({ appliedVersion: version, appliedAt: new Date() })
    .where(and(eq(acState.id, 1), lt(acState.appliedVersion, version), gte(acState.version, version)))
}
