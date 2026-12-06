"use server"

import { revalidatePath } from "next/cache"
import { requireSession } from "@/lib/auth"
import { setAc } from "@/lib/ac"
import { parseAcForm } from "@/lib/ac-options"

export async function saveAc(_prev: { error?: string; ok?: boolean; at?: number } | undefined, formData: FormData) {
  await requireSession()
  const parsed = parseAcForm(formData.get("power"), formData.get("mode"), formData.get("temperature"), formData.get("fan"))
  if ("error" in parsed) return { error: parsed.error }
  await setAc(parsed)
  revalidatePath("/")
  return { ok: true, at: Date.now() } // `at` makes each send a new state, so every send toasts
}
