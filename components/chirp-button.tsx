"use client"

import { useActionState, useEffect } from "react"
import { Music } from "lucide-react"
import { toast } from "sonner"
import { chirp } from "@/lib/actions/device"
import { Button } from "@/components/ui/button"

export function ChirpButton() {
  const [state, action, sending] = useActionState(chirp, undefined)

  useEffect(() => {
    if (state?.ok) toast.success("Sent. The robot chirps within a few seconds.")
  }, [state])

  return (
    <form action={action}>
      <Button variant="ghost" size="sm" type="submit" disabled={sending}>
        <Music data-icon="inline-start" />
        {sending ? "Sending…" : "Chirp"}
      </Button>
    </form>
  )
}
