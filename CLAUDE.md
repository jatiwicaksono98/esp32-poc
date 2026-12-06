@AGENTS.md

# Room Temp

Single-user site: an ESP32 posts room temperature, the site logs and graphs it, and emails the owner once per limit crossing. Design: `docs/superpowers/specs/2026-11-30-room-temp-monitor-design.md`. Device contract: `docs/esp32-integration.md`.

## Layout

- `app/api/readings/route.ts` — device endpoint (Bearer `DEVICE_KEY`, `lib/device-auth.ts`); `lib/ingest.ts` — `recordReading` (insert → alert state machine → compare-and-swap on `settings.alert_state` so racing readings send one email) and `getSettings` (creates the single settings row on first use)
- `app/api/commands/route.ts` — device collects queued commands (`lib/commands.ts`: one `DELETE … RETURNING`, drops >2 min old, at most 5 per poll; check: `scripts/check-commands.ts`); the dashboard's Chirp button queues them (`lib/actions/device.ts`)
- `lib/ac.ts` — the single `ac_state` row: wanted setting + `version` (bumped on every dashboard send) and `applied_version` (reported by the device in its poll body `{"acApplied":n}`; only moves forward); `lib/ac-options.ts` — pure choices/parsing shared with the browser (`components/ac-panel.tsx`; check: `scripts/check-ac.ts`). The owner's Daikin is DAIKIN216: 18–32 °C, fan 0 = auto or 1–5
- `lib/alerts.ts` — `nextAlertState`, `RESET_BUFFER` 0.5 (pure; check: `npx tsx scripts/check-alerts.ts`)
- `lib/readings.ts` — `parseReading` (JSON number in -40…85), `parseLimits`, `RANGES`/`parseRange` (pure; `scripts/check-readings.ts`)
- `lib/email.ts` — `alertEmail` (pure, `ALERT_TIMEZONE`) and `sendAlertEmail` (Resend via fetch, never throws)
- `lib/auth.ts` — NextAuth Credentials, one user from env (`AUTH_USERNAME`, `AUTH_PASSWORD_HASH` = `scrypt:<salt>:<key>` from `lib/password.ts`); per-IP (IPv6 per /64, `lib/login-limit-key.ts`) lockout in `authorize` (`lib/login-limit.ts`: records the attempt *then* counts, so parallel bursts can't slip past) so direct callback POSTs are limited too; `lib/login-errors.ts` maps errors to form messages
- `proxy.ts` — Next 16's renamed middleware: everything needs login except `/login`, `/api/auth/*`, `/api/readings`, `/api/commands`
- `lib/dashboard.ts` — page queries; the chart is bucket-averaged in SQL (`date_bin`)
- `app/page.tsx` + `components/*` — the one page; palette tokens (`--hot`, `--cold`, `--ok`) in `app/globals.css`
- `db/schema.ts`, `drizzle/` (commit migrations), `db/seed.ts` (refuses a non-empty DB)
- `npm run check` runs every `scripts/check-*.ts`

Add shadcn components with `npx shadcn add <name>`; it writes `import { cn } from "cn"`, so fix that to `@/lib/utils`.
