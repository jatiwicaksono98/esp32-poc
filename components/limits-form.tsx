"use client"

import { useActionState, useEffect } from "react"
import { toast } from "sonner"
import { saveLimits } from "@/lib/actions/limits"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function LimitsForm({ low, high }: { low: number; high: number }) {
  const [state, action, saving] = useActionState(saveLimits, undefined)

  useEffect(() => {
    if (state?.error) toast.error(state.error)
    else if (state?.ok) toast.success("Limits saved")
  }, [state])

  return (
    <form action={action} className="space-y-3">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">Alert limits</p>
      <div className="flex items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="high" className="text-hot">High °C</Label>
          <Input id="high" name="high" type="number" step="0.1" defaultValue={high} required className="w-24 tabular-nums" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="low" className="text-cold">Low °C</Label>
          <Input id="low" name="low" type="number" step="0.1" defaultValue={low} required className="w-24 tabular-nums" />
        </div>
        <Button type="submit" variant="outline" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
      </div>
      <p className="text-xs text-muted-foreground">One email when it crosses; it resets 0.5° back inside.</p>
    </form>
  )
}
