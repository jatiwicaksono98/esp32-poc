import { formatDistanceToNowStrict } from "date-fns"
import type { AlertState } from "@/lib/alerts"
import { railScale } from "@/lib/rail"
import { cn } from "@/lib/utils"

const STATUS: Record<AlertState, { label: string; className: string }> = {
  normal: { label: "In range", className: "text-ok" },
  high: { label: "Above high", className: "text-hot" },
  low: { label: "Below low", className: "text-cold" },
}

export function CurrentCard({
  latest,
  low,
  high,
  alertState,
}: {
  latest: { temperature: number; receivedAt: Date } | null
  low: number
  high: number
  alertState: AlertState
}) {
  if (!latest) {
    return (
      <div className="space-y-3">
        <p className="font-display text-[clamp(5.5rem,22vw,9.5rem)] leading-[0.85] tracking-tight text-muted-foreground/40">
          --.-<span className="align-top text-[0.4em]">°C</span>
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">
          No readings yet. Once the ESP32 is online they appear here; until then, send a test
          reading with the curl command in the README.
        </p>
      </div>
    )
  }
  const status = STATUS[alertState]
  return (
    <div className="flex items-end gap-6 sm:gap-10">
      <div>
        <p className={cn("text-xs font-medium uppercase tracking-[0.18em]", status.className)}>{status.label}</p>
        <p className="font-display text-[clamp(5.5rem,22vw,9.5rem)] leading-[0.85] tracking-tight tabular-nums">
          {latest.temperature.toFixed(1)}
          <span className="align-top text-[0.4em] text-muted-foreground">°C</span>
        </p>
        <p className="mt-3 text-sm text-muted-foreground">
          {formatDistanceToNowStrict(latest.receivedAt, { addSuffix: true })}
        </p>
      </div>
      <RangeRail temperature={latest.temperature} low={low} high={high} alertState={alertState} />
    </div>
  )
}

// A thermometer-like scale: the band between the limits, and a tick where the room is now.
function RangeRail({ temperature, low, high, alertState }: { temperature: number; low: number; high: number; alertState: AlertState }) {
  const { pct } = railScale(low, high)
  const marker = alertState === "high" ? "bg-hot" : alertState === "low" ? "bg-cold" : "bg-foreground"
  return (
    <div className="relative mb-1 h-40 w-14 shrink-0" aria-hidden>
      <div className="absolute inset-y-0 left-2 w-1.5 rounded-full bg-muted" />
      <div
        className="absolute left-2 w-1.5 rounded-full bg-ok/40"
        style={{ bottom: `${pct(low)}%`, height: `${pct(high) - pct(low)}%` }}
      />
      {[["high", high], ["low", low]].map(([name, v]) => (
        <span
          key={name}
          className="absolute left-5 -translate-y-1/2 text-[11px] tabular-nums text-muted-foreground"
          style={{ top: `${100 - pct(v as number)}%` }}
        >
          {v}°
        </span>
      ))}
      <div
        className={cn("absolute left-0.5 h-1 w-4.5 -translate-y-1/2 rounded-full transition-[top] duration-700 ease-out", marker)}
        style={{ top: `${100 - pct(temperature)}%` }}
      />
    </div>
  )
}
