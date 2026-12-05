"use server"

import { requireSession } from "@/lib/auth"
import { queueCommand } from "@/lib/commands"

export async function chirp(): Promise<{ ok: true; at: number }> {
  await requireSession()
  await queueCommand("chirp")
  return { ok: true, at: Date.now() } // `at` makes each tap a new state, so every tap toasts
}
