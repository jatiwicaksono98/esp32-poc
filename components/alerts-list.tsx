import { ArrowDown, ArrowUp } from "lucide-react"
import { LocalTime } from "@/components/local-time"
import { cn } from "@/lib/utils"

type Alert = { id: number; direction: "high" | "low"; temperature: number; limitValue: number; createdAt: Date; emailSent: boolean }

export function AlertsList({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) {
    return <p className="text-sm text-muted-foreground">No alerts yet. You&apos;ll get an email the moment the room leaves your limits.</p>
  }
  return (
    <ul className="divide-y">
      {alerts.map((a) => {
        const Icon = a.direction === "high" ? ArrowUp : ArrowDown
        return (
          <li key={a.id} className="flex items-center gap-3 py-3 text-sm">
            <Icon className={cn("size-4 shrink-0", a.direction === "high" ? "text-hot" : "text-cold")} aria-hidden />
            <span className="tabular-nums font-medium">{a.temperature.toFixed(1)}°C</span>
            <span className="text-muted-foreground">
              {a.direction === "high" ? "above" : "below"} {a.limitValue}°
            </span>
            <LocalTime iso={a.createdAt.toISOString()} className="ml-auto text-muted-foreground tabular-nums" />
            <span className={cn("w-20 text-right text-xs", a.emailSent ? "text-muted-foreground" : "text-destructive")}>
              {a.emailSent ? "Email sent" : "Email failed"}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
