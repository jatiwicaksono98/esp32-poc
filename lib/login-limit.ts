import { and, eq, gt, lt, sql } from "drizzle-orm"
import { db } from "@/db"
import { loginAttempts } from "@/db/schema"

const MAX_FAILS = 5
const WINDOW = sql`now() - interval '15 minutes'`

// Counted per IP so a stranger can't lock the owner out from elsewhere.
// ponytail: lockout ends as the oldest of the 5 failures ages past 15 minutes
export async function isLockedOut(ip: string): Promise<boolean> {
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.ip, ip), gt(loginAttempts.attemptedAt, WINDOW)))
  return n >= MAX_FAILS
}

export async function recordFailedLogin(ip: string): Promise<void> {
  await db.insert(loginAttempts).values({ ip })
  await db.delete(loginAttempts).where(lt(loginAttempts.attemptedAt, sql`now() - interval '1 day'`))
}

export async function clearFailedLogins(ip: string): Promise<void> {
  await db.delete(loginAttempts).where(eq(loginAttempts.ip, ip))
}
