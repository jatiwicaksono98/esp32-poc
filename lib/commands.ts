import { db } from "@/db"
import { deviceCommands } from "@/db/schema"

export type DeviceCommand = (typeof deviceCommands.command.enumValues)[number]

// A command the device didn't collect within this long is dropped: a chirp asked for while the
// device was offline would be a surprise an hour later.
export const COMMAND_TTL_MS = 2 * 60 * 1000

// At most this many per poll. The device polls every 5 s and five chirps take about 3 s, so the
// sounds never pile up behind each other; taps beyond this between two polls are dropped.
export const MAX_COMMANDS_PER_POLL = 5

export async function queueCommand(command: DeviceCommand) {
  await db.insert(deviceCommands).values({ command })
}

// Takes everything waiting (one statement, so two racing polls never both get a command) and
// returns the fresh ones.
export async function takeCommands(now = Date.now()): Promise<DeviceCommand[]> {
  const rows = await db.delete(deviceCommands).returning({ command: deviceCommands.command, createdAt: deviceCommands.createdAt })
  return freshCommands(rows, now)
}

// Pure: drops stale commands and keeps the first MAX_COMMANDS_PER_POLL in the order they were asked.
// Repeats stay: three taps are three chirps.
export function freshCommands(rows: { command: DeviceCommand; createdAt: Date }[], now: number): DeviceCommand[] {
  const fresh = rows
    .filter((r) => now - r.createdAt.getTime() <= COMMAND_TTL_MS)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((r) => r.command)
  return fresh.slice(0, MAX_COMMANDS_PER_POLL)
}
