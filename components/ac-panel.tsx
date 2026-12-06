"use client"

import { useActionState, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { formatDistanceToNowStrict } from "date-fns"
import { Minus, Plus } from "lucide-react"
import { toast } from "sonner"
import { saveAc } from "@/lib/actions/ac"
import { AC_FAN_AUTO, AC_FAN_MAX, AC_MODES, AC_TEMP, type AcMode } from "@/lib/ac-options"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export type AcPanelProps = {
  power: boolean
  mode: AcMode
  temperature: number
  fan: number
  version: number
  appliedVersion: number
  updatedAt: string
  appliedAt: string | null
}

const MODE_LABEL: Record<AcMode, string> = { cool: "Cool", dry: "Dry", fan: "Fan", auto: "Auto" }
const FANS = Array.from({ length: AC_FAN_MAX - AC_FAN_AUTO + 1 }, (_, i) => AC_FAN_AUTO + i)
const fanLabel = (f: number) => (f === AC_FAN_AUTO ? "Auto" : String(f))
const WAIT_REFRESH_MS = 3000 // while the robot hasn't confirmed, look again this often
const WAIT_GIVE_UP_MS = 60_000 // then stop looking and say it may be offline

export function AcPanel(ac: AcPanelProps) {
  const router = useRouter()
  const [state, action, sending] = useActionState(saveAc, undefined)
  const [temperature, setTemperature] = useState(ac.temperature)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (state?.error) toast.error(state.error)
    else if (state?.ok) toast.success("Sent. The robot passes it to the AC within a few seconds.")
  }, [state])

  const waiting = ac.version > ac.appliedVersion
  const waitedMs = now - new Date(ac.updatedAt).getTime()
  const gaveUp = waiting && waitedMs > WAIT_GIVE_UP_MS

  // While waiting, refresh the page data until the robot confirms (or we give up).
  useEffect(() => {
    if (!waiting || gaveUp) return
    const id = setInterval(() => {
      setNow(Date.now())
      router.refresh()
    }, WAIT_REFRESH_MS)
    return () => clearInterval(id)
  }, [waiting, gaveUp, router])

  const current = ac.power
    ? `On · ${MODE_LABEL[ac.mode]}${ac.mode === "cool" || ac.mode === "auto" ? ` ${ac.temperature}°` : ""} · fan ${fanLabel(ac.fan)}`
    : "Off"

  return (
    <form action={action} className="space-y-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-3xl">Air conditioner</h2>
        <AcStatus version={ac.version} waiting={waiting} gaveUp={gaveUp} current={current} appliedAt={ac.appliedAt} />
      </div>

      <div className="grid gap-5 sm:grid-cols-[auto_auto_1fr] sm:items-end">
        <Field label="Mode">
          <Segmented name="mode" options={AC_MODES.map((m) => ({ value: m, label: MODE_LABEL[m] }))} defaultValue={ac.mode} />
        </Field>

        <Field label="Temperature">
          <div className="flex items-center gap-1">
            <Button type="button" variant="outline" size="icon-sm" aria-label="Cooler"
              onClick={() => setTemperature((t) => Math.max(AC_TEMP.min, t - 1))} disabled={temperature <= AC_TEMP.min}>
              <Minus />
            </Button>
            <output className="w-14 text-center font-display text-2xl tabular-nums" aria-live="polite">{temperature}°</output>
            <Button type="button" variant="outline" size="icon-sm" aria-label="Warmer"
              onClick={() => setTemperature((t) => Math.min(AC_TEMP.max, t + 1))} disabled={temperature >= AC_TEMP.max}>
              <Plus />
            </Button>
            <input type="hidden" name="temperature" value={temperature} />
          </div>
        </Field>

        <Field label="Fan">
          <Segmented name="fan" options={FANS.map((f) => ({ value: String(f), label: f === AC_FAN_MAX ? "5 max" : fanLabel(f) }))} defaultValue={String(ac.fan)} />
        </Field>
      </div>

      <div className="flex gap-2">
        <Button type="submit" name="power" value="on" disabled={sending}>{sending ? "Sending…" : "Turn on"}</Button>
        <Button type="submit" name="power" value="off" variant="outline" disabled={sending}>Turn off</Button>
      </div>
      <p className="text-xs text-muted-foreground">
        &ldquo;Turn on&rdquo; sends the mode, temperature and fan above. The robot checks every 5 s and needs to see the AC.
      </p>
    </form>
  )
}

function AcStatus({ version, waiting, gaveUp, current, appliedAt }: {
  version: number; waiting: boolean; gaveUp: boolean; current: string; appliedAt: string | null
}) {
  if (version === 0) return <p className="text-sm text-muted-foreground">Not sent yet</p>
  if (gaveUp) return <p className="text-sm text-hot">The robot hasn&rsquo;t picked it up. Is it plugged in and on Wi-Fi?</p>
  if (waiting) return <p className="animate-pulse text-sm text-muted-foreground">Waiting for the robot…</p>
  return (
    <p className="text-right text-sm">
      <span className="font-medium">{current}</span>
      <span className="block text-xs text-muted-foreground" suppressHydrationWarning>
        sent to the AC {appliedAt ? formatDistanceToNowStrict(new Date(appliedAt), { addSuffix: true }) : ""} ✓
      </span>
    </p>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">{label}</legend>
      {children}
    </fieldset>
  )
}

// Radio buttons that look like a row of toggle buttons.
function Segmented({ name, options, defaultValue }: { name: string; options: { value: string; label: string }[]; defaultValue: string }) {
  return (
    <div className="inline-flex rounded-lg border p-0.5">
      {options.map((o) => (
        <label key={o.value} className="relative">
          <input type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} className="peer sr-only" />
          <span className={cn(
            "block cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-sm tabular-nums text-muted-foreground transition-colors",
            "hover:text-foreground peer-checked:bg-foreground peer-checked:text-background",
            "peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
          )}>
            {o.label}
          </span>
        </label>
      ))}
    </div>
  )
}
