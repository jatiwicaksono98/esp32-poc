"use client"

// Rendered in the viewer's own time zone; the server's guess is replaced on hydration.
export function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const d = new Date(iso)
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {d.toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
    </time>
  )
}
