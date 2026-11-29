import { and, eq, gt, lt, sql } from "drizzle-orm"
import { db } from "@/db"
import { loginAttempts } from "@/db/schema"

const MAX_ATTEMPTS = 5

// Records the attempt *before* counting, so a burst of simultaneous requests can't all read
// "under the limit" first: the k-th insert to land always sees at least k rows.
// Returns true when this attempt is over the limit and must be refused unchecked.
// ponytail: attempts while locked are recorded too, so hammering keeps the lock on; it lifts
// 15 minutes after the attempts stop.
export async function registerLoginAttempt(key: string): Promise<boolean> {
  await db.insert(loginAttempts).values({ ip: key })
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.ip, key), gt(loginAttempts.attemptedAt, sql`now() - interval '15 minutes'`)))
  await db.delete(loginAttempts).where(lt(loginAttempts.attemptedAt, sql`now() - interval '1 day'`))
  return n > MAX_ATTEMPTS
}

// After a correct password: forget that client's attempts.
export async function clearLoginAttempts(key: string): Promise<void> {
  await db.delete(loginAttempts).where(eq(loginAttempts.ip, key))
}
