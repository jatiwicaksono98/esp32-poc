"use server"

import { eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { db } from "@/db"
import { settings } from "@/db/schema"
import { requireSession } from "@/lib/auth"
import { getSettings } from "@/lib/ingest"
import { parseLimits } from "@/lib/readings"

export async function saveLimits(_prev: { error?: string; ok?: boolean } | undefined, formData: FormData) {
  await requireSession()
  const parsed = parseLimits(formData.get("low"), formData.get("high"))
  if ("error" in parsed) return { error: parsed.error }

  await getSettings() // makes sure the row exists
  await db.update(settings).set({ lowLimit: parsed.low, highLimit: parsed.high }).where(eq(settings.id, 1))
  revalidatePath("/")
  return { ok: true }
}
