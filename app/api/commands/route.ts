import { NextResponse } from "next/server"
import { isDeviceAuthorized } from "@/lib/device-auth"
import { takeCommands } from "@/lib/commands"
import { getAc, markAcApplied } from "@/lib/ac"
import { parseAcApplied } from "@/lib/ac-options"

// POST /api/commands  Authorization: Bearer <DEVICE_KEY>  optional body {"acApplied": 7}
// 200 {"commands":["chirp","chirp"],"ac":{"version":7,"power":true,"mode":"cool","temp":22,"fan":5}}
// Collecting removes the commands (one per tap, at most 5), so each runs once. `ac` is the wanted
// AC setting; the device sends it when `version` is newer than the one it last applied, then
// reports that version back in its next poll. POST, not GET, because it changes something.
// Contract: docs/esp32-integration.md
export async function POST(req: Request) {
  if (!isDeviceAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  let body: unknown = null
  try {
    body = await req.json()
  } catch {
    // no body (older firmware) is fine
  }
  const applied = parseAcApplied(body)
  if (applied !== null) await markAcApplied(applied)

  const [commands, ac] = await Promise.all([takeCommands(), getAc()])
  return NextResponse.json({
    commands,
    ac: { version: ac.version, power: ac.power, mode: ac.mode, temp: ac.temperature, fan: ac.fan },
  })
}
