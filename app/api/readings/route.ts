import { NextResponse } from "next/server"
import { isDeviceAuthorized } from "@/lib/device-auth"
import { parseReading } from "@/lib/readings"
import { recordReading } from "@/lib/ingest"

// POST /api/readings  Authorization: Bearer <DEVICE_KEY>  {"temperature": 24.5}
// 201 {"ok":true,"alert":"normal"|"high"|"low","low":18,"high":30}
// Contract for the firmware: docs/esp32-integration.md
export async function POST(req: Request) {
  if (!isDeviceAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Body must be JSON like {"temperature": 24.5}' }, { status: 400 })
  }
  const parsed = parseReading(body)
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const state = await recordReading(parsed.temperature)
  return NextResponse.json({ ok: true, ...state }, { status: 201 })
}
