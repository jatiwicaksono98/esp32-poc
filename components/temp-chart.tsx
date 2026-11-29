"use client"

import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import type { Range } from "@/lib/readings"

const config = { temperature: { label: "Temperature", color: "var(--chart-1)" } } satisfies ChartConfig

// Axis and tooltip run in the browser, so times are in the viewer's time zone.
const tick = (range: Range) => (iso: string) =>
  new Date(iso).toLocaleString(undefined, range === "24h" ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" })

export function TempChart({ data, low, high, range }: { data: { t: string; temperature: number }[]; low: number; high: number; range: Range }) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
        No readings in this period.
      </div>
    )
  }
  const temps = data.map((d) => d.temperature)
  const domain = [Math.floor(Math.min(...temps, low) - 1), Math.ceil(Math.max(...temps, high) + 1)]

  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full sm:h-80">
      <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="2 4" />
        <XAxis dataKey="t" tickFormatter={tick(range)} tickLine={false} axisLine={false} minTickGap={40} />
        <YAxis domain={domain} tickLine={false} axisLine={false} width={44} tickFormatter={(v) => `${v}°`} />
        <ReferenceLine y={high} stroke="var(--hot)" strokeDasharray="6 4" ifOverflow="extendDomain" />
        <ReferenceLine y={low} stroke="var(--cold)" strokeDasharray="6 4" ifOverflow="extendDomain" />
        <ChartTooltip
          cursor={{ stroke: "var(--border)" }}
          content={
            <ChartTooltipContent
              labelFormatter={(_, p) => new Date(p[0]?.payload.t).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              formatter={(v) => `${Number(v).toFixed(1)} °C`}
            />
          }
        />
        <Line dataKey="temperature" type="monotone" stroke="var(--color-temperature)" strokeWidth={1.75} dot={false} isAnimationActive={false} />
      </LineChart>
    </ChartContainer>
  )
}
