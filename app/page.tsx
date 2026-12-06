import Link from "next/link"
import { LogOut } from "lucide-react"
import { logout } from "@/lib/actions/auth"
import { getChart, getLatestReading, getRecentAlerts } from "@/lib/dashboard"
import { getSettings } from "@/lib/ingest"
import { getAc } from "@/lib/ac"
import { parseRange, RANGES } from "@/lib/readings"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { AcPanel } from "@/components/ac-panel"
import { AlertsList } from "@/components/alerts-list"
import { AutoRefresh } from "@/components/auto-refresh"
import { ChirpButton } from "@/components/chirp-button"
import { CurrentCard } from "@/components/current-card"
import { LimitsForm } from "@/components/limits-form"
import { TempChart } from "@/components/temp-chart"
import { ThemeToggle } from "@/components/theme-toggle"

const reveal = "animate-in fade-in slide-in-from-bottom-2 duration-700 ease-out fill-mode-both motion-reduce:animate-none"

export default async function Home({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = parseRange((await searchParams).range)
  const [settings, latest, chart, alerts, ac] = await Promise.all([getSettings(), getLatestReading(), getChart(range), getRecentAlerts(), getAc()])

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 sm:px-8">
      <AutoRefresh seconds={60} />
      <header className="flex items-center justify-between py-5">
        <p className="font-display text-2xl">Room Temp</p>
        <div className="flex items-center gap-1">
          <ChirpButton />
          <ThemeToggle />
          <form action={logout}>
            <Button variant="ghost" size="sm" type="submit">
              <LogOut data-icon="inline-start" />
              Log out
            </Button>
          </form>
        </div>
      </header>

      <section className={cn("grid gap-10 border-y py-10 sm:grid-cols-[1fr_auto] sm:items-end", reveal)}>
        <CurrentCard latest={latest} low={settings.lowLimit} high={settings.highLimit} alertState={settings.alertState} />
        <LimitsForm low={settings.lowLimit} high={settings.highLimit} />
      </section>

      <section className={cn("border-b py-10", reveal, "delay-100")}>
        <AcPanel
          power={ac.power}
          mode={ac.mode}
          temperature={ac.temperature}
          fan={ac.fan}
          version={ac.version}
          appliedVersion={ac.appliedVersion}
          updatedAt={ac.updatedAt.toISOString()}
          appliedAt={ac.appliedAt?.toISOString() ?? null}
        />
      </section>

      <section className={cn("space-y-4 py-10", reveal, "delay-150")}>
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-3xl">History</h2>
          <nav className="flex gap-1 text-sm" aria-label="Time range">
            {Object.keys(RANGES).map((r) => (
              <Link
                key={r}
                href={`/?range=${r}`}
                scroll={false}
                aria-current={r === range ? "page" : undefined}
                className={cn(
                  "rounded-md px-2.5 py-1 tabular-nums transition-colors",
                  r === range ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {r}
              </Link>
            ))}
          </nav>
        </div>
        <TempChart data={chart} low={settings.lowLimit} high={settings.highLimit} range={range} />
      </section>

      <section className={cn("space-y-2 border-t pt-10", reveal, "delay-200")}>
        <h2 className="font-display text-3xl">Alerts</h2>
        <AlertsList alerts={alerts} />
      </section>
    </main>
  )
}
