type Alert = { direction: "high" | "low"; temperature: number; limit: number; at: Date }

function formatTime(at: Date, timeZone: string) {
  const opts: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short", hourCycle: "h23" }
  try {
    return `${at.toLocaleString("en-GB", { ...opts, timeZone })} (${timeZone})`
  } catch {
    return `${at.toLocaleString("en-GB", { ...opts, timeZone: "UTC" })} (UTC)` // invalid ALERT_TIMEZONE
  }
}

export function alertEmail(a: Alert, timeZone: string): { subject: string; text: string } {
  const word = a.direction === "high" ? "above" : "below"
  const limitName = a.direction === "high" ? "high" : "low"
  return {
    subject: `Room temperature ${word} ${a.limit}°C: ${a.temperature}°C`,
    text: [
      `Your room is at ${a.temperature}°C, ${word} your ${limitName} limit of ${a.limit}°C.`,
      `Reading received ${formatTime(a.at, timeZone)}.`,
      "",
      "You won't get another email until the temperature is back in range and crosses again.",
    ].join("\n"),
  }
}

// Never throws: a failed email must not lose the reading. Returns whether Resend accepted it.
export async function sendAlertEmail(a: Alert): Promise<boolean> {
  const { RESEND_API_KEY, ALERT_EMAIL_FROM, ALERT_EMAIL_TO, ALERT_TIMEZONE } = process.env
  if (!RESEND_API_KEY || !ALERT_EMAIL_FROM || !ALERT_EMAIL_TO) {
    console.error("Alert email not sent: RESEND_API_KEY, ALERT_EMAIL_FROM or ALERT_EMAIL_TO is missing")
    return false
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: ALERT_EMAIL_FROM, to: ALERT_EMAIL_TO, ...alertEmail(a, ALERT_TIMEZONE || "UTC") }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) console.error(`Alert email not sent: Resend ${res.status} ${await res.text()}`)
    return res.ok
  } catch (e) {
    console.error("Alert email not sent:", e)
    return false
  }
}
