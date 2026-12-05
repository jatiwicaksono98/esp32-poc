import { NextResponse } from "next/server"
import { isDeviceAuthorized } from "@/lib/device-auth"
import { takeCommands } from "@/lib/commands"

// POST /api/commands  Authorization: Bearer <DEVICE_KEY>  (no body)
// 200 {"commands":["chirp","chirp"]} (one per tap, at most 5) or {"commands":[]}. Collecting removes them, so each runs once.
// POST, not GET, because it changes something. Contract: docs/esp32-integration.md
export async function POST(req: Request) {
  if (!isDeviceAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return NextResponse.json({ commands: await takeCommands() })
}
