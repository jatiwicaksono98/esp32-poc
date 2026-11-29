# Room Temperature Monitor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-user Next.js site that receives room temperature readings from an ESP32, graphs them, and emails the owner once per limit crossing.

**Architecture:** One Next.js 16 App Router app at the repo root. The ESP32 posts to `POST /api/readings`, which is guarded by a Bearer device key. Each reading is saved to Neon through Drizzle and run through a pure alert state machine. A compare-and-swap update on the single settings row decides which request sends the email (through Resend). One login-protected dashboard page reads the data in server components. Login uses NextAuth Credentials against an env-stored scrypt hash, with failed attempts counted per IP in the database.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, Drizzle ORM 0.45 + drizzle-kit 0.31, `@neondatabase/serverless` (neon-http), NextAuth 5 beta, shadcn (radix-nova) + Tailwind 4, Recharts (via `shadcn add chart`), date-fns, sonner, next-themes. Resend is called through its REST API with `fetch`, so it isn't a new dependency.

**Spec:** `docs/superpowers/specs/2026-11-30-room-temp-monitor-design.md`

## Global Constraints

- The stack and versions come from `../crowd/package.json`. Copy the `db:*` scripts verbatim. Add new dependencies only through `npx shadcn add`.
- **Read `node_modules/next/dist/docs/` before writing Next.js code.** This Next 16 release has breaking changes, and the route guard lives in `proxy.ts` (exporting `proxy`), not `middleware.ts`.
- Follow the patterns in `../crowd`: `db/index.ts` (neon-http), `lib/bot-auth.ts` (sha256 + `timingSafeEqual` Bearer check), `lib/actions/auth.ts` (login as a server action with `useActionState`), and `lib/actions/*` returning `{ error }` instead of throwing for errors the user can fix.
- Pure rules live in `lib/*.ts` with no database access. Each has an assert-based check run with `npx tsx scripts/check-<name>.ts`, like crowd's `scripts/check-*.ts`. There's no test framework.
- Temperatures are in °C. A valid reading is a finite JSON **number** in [−40, 85].
- Default limits are low 18 and high 30. The reset buffer is `0.5`, as a code constant.
- Lockout: 5 failed attempts within 15 minutes from the same IP. The IP is the first entry of `x-forwarded-for`, or `"unknown"`.
- Environment variables (exact names): `DATABASE_URL`, `AUTH_SECRET`, `AUTH_USERNAME`, `AUTH_PASSWORD_HASH`, `DEVICE_KEY`, `RESEND_API_KEY`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO`, `ALERT_TIMEZONE` (IANA name, default `UTC`).
- UI copy is English and in sentence case. Times shown in the browser use the browser's local time zone.
- Don't deploy. The owner deploys to Vercel.
- **Before Task 2, ask the owner for a `DATABASE_URL`** (a Neon database or branch for development) and put it in `.env`. Other variables can use local test values. Resend can be tested once the owner gives a key.

## Review Focus

1. **Badly formed bodies from the device.** Non-JSON, `{"temperature":"24.5"}` (a string), `null`, `NaN`, or a missing field must return `400` with a reason, never `500`. Pinned in Task 3's `check-readings.ts` and Task 4's curl checks.
2. **Two out-of-range readings arriving together.** Exactly one alert row and one email. Pinned in Task 4, Step 7, with parallel curl.
3. **Limits edited while an alert is active.** For example, state `high` at 31 °C and the owner raises high to 35: the next reading of 31 must return the state to `normal` (31 ≤ 34.5), and a later crossing above 35 must email again. Pinned in Task 3's `check-alerts.ts`.
4. **Resend down, key missing, or sender domain unverified.** The reading is still saved, the response is still `201`, and the alert is saved with `emailSent = false` and shown as "Email failed". Pinned in Task 4, Step 8.
5. **A brand-new database with no readings, no alerts, and no settings row.** The dashboard renders empty states (including a pointer to the curl example) and the default limits 18/30, with no crash. Pinned in Task 6, Step 6.

---

### Task 1: Scaffold the app

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `components.json`, `drizzle.config.ts` (copy from `../crowd`)
- Create: `app/layout.tsx`, `app/globals.css`, `app/page.tsx` (placeholder), `components/theme-provider.tsx`, `lib/utils.ts`, `AGENTS.md`
- Create: `.env.example`
- Modify: `.gitignore` (merge in crowd's `.gitignore` and keep `.superpowers/`; add `!.env.example` after `.env*`)

**Interfaces:**
- Produces: the `@/*` path alias, `cn()` from `@/lib/utils`, and the shadcn ui components `button card input label badge sonner chart` in `components/ui/`, plus `npm run check`.

- [ ] **Step 1: Copy the config files and create `package.json`.** Use crowd's dependencies and scripts, with `"name": "room-temp"`. Add these scripts:
  - `"hash-password": "npx tsx scripts/hash-password.ts"`
  - `"check": "for f in scripts/check-*.ts; do npx tsx \"$f\" || exit 1; done"`
- [ ] **Step 2: Copy `AGENTS.md` from crowd** (the Next.js agent rules block). Copy `components/theme-provider.tsx` and `lib/utils.ts` (`cn` only).
- [ ] **Step 3: Set up `app/globals.css`.** Copy crowd's imports and `@custom-variant` lines, but not its brown palette: start from the shadcn neutral tokens. Task 6 does the visual design.
- [ ] **Step 4: Write `app/layout.tsx`.** It wraps the app in `ThemeProvider` (`attribute="class"`, `defaultTheme="system"`, `enableSystem`) and `<Toaster />`, with `<html suppressHydrationWarning>`.
- [ ] **Step 5: Install and add components.** Run `npm install`, then `npx shadcn add button card input label badge sonner chart`. Check that each generated `cn` import points at `@/lib/utils`.
- [ ] **Step 6: Write `.env.example`** with every variable from Global Constraints. Give each one a comment saying what it's for and where to get it, plus an example value:
  - `DATABASE_URL`: Neon dashboard → Connection string
  - `AUTH_SECRET` and `DEVICE_KEY`: `openssl rand -base64 32`
  - `AUTH_PASSWORD_HASH`: `npm run hash-password`. Use the exact format `scrypt:<salt hex>:<hash hex>`; there's no `$`, because dotenv expands `$`.
  - `RESEND_API_KEY`: Resend dashboard → API keys
  - `ALERT_EMAIL_FROM`: for example `Room Temp <onboarding@resend.dev>`. Note that without a verified domain, Resend only delivers to your own account email.
  - `ALERT_TIMEZONE`: for example `Asia/Jakarta`
- [ ] **Step 7: Verify.** Run `npm run build`. Expected: the build succeeds.
- [ ] **Step 8: Commit** with `git commit -m "chore: scaffold Next.js app"`.

### Task 2: Database schema

**Files:**
- Create: `db/schema.ts`, `db/index.ts` (copy crowd's), `drizzle/` (generated)

**Interfaces:**
- Produces (Drizzle tables exported from `@/db/schema`, imported with `db` from `@/db`):
  - `readings`: `id` (identity pk), `temperature` (double precision, not null), `receivedAt` (`received_at` timestamptz, not null, default now). Index on `receivedAt`.
  - `settings`: `id` (integer pk, default 1, check `id = 1`), `lowLimit` (double, not null, default 18), `highLimit` (double, not null, default 30), `alertState` (pg enum `alert_state`: `normal|high|low`, not null, default `normal`). There's a check that `low_limit < high_limit`.
  - `alerts`: `id` (identity pk), `direction` (pg enum `alert_direction`: `high|low`), `temperature` (double), `limitValue` (`limit_value` double), `createdAt` (timestamptz default now), `emailSent` (boolean, not null, default false). Index on `createdAt`.
  - `loginAttempts`: `id` (identity pk), `ip` (text, not null), `attemptedAt` (timestamptz default now). Index on `(ip, attemptedAt)`.

- [ ] **Step 1: Write `db/schema.ts`** as described above.
- [ ] **Step 2: Generate and apply the migration.** Run `npm run db:generate`, then `npm run db:migrate`. Expected: one SQL file in `drizzle/`, and the migration applies without errors.
- [ ] **Step 3: Verify.** Open `npm run db:studio` or query the database and check that all four tables exist.
- [ ] **Step 4: Commit** with `git commit -m "feat: database schema"`.

### Task 3: Pure rules (alert state, readings, limits)

**Files:**
- Create: `lib/alerts.ts`, `lib/readings.ts`
- Test: `scripts/check-alerts.ts`, `scripts/check-readings.ts`

**Interfaces:**
- Produces:
  - `lib/alerts.ts`:
    - `type AlertState = "normal" | "high" | "low"`
    - `const RESET_BUFFER = 0.5`
    - `nextAlertState(state: AlertState, temperature: number, limits: { low: number; high: number }): AlertState`
  - `lib/readings.ts`:
    - `const TEMP_MIN = -40`, `const TEMP_MAX = 85`
    - `parseReading(body: unknown): { temperature: number } | { error: string }`
    - `parseLimits(low: unknown, high: unknown): { low: number; high: number } | { error: string }`. The arguments are FormData strings or numbers.
    - `type Range = "24h" | "7d" | "30d"`
    - `const RANGES: Record<Range, { hours: number; bucketMinutes: number }> = { "24h": { hours: 24, bucketMinutes: 5 }, "7d": { hours: 168, bucketMinutes: 30 }, "30d": { hours: 720, bucketMinutes: 120 } }`
    - `parseRange(v: unknown): Range`, which falls back to `"24h"`

- [ ] **Step 1: Write `scripts/check-alerts.ts`.** Use `L = { low: 18, high: 30 }`.

```ts
assert.equal(nextAlertState("normal", 30, L), "normal")      // equal to a limit is inside
assert.equal(nextAlertState("normal", 30.1, L), "high")
assert.equal(nextAlertState("normal", 17.9, L), "low")
assert.equal(nextAlertState("high", 29.9, L), "high")        // wobble: inside the buffer
assert.equal(nextAlertState("high", 30.5, L), "high")
assert.equal(nextAlertState("high", 29.5, L), "normal")      // exactly high − 0.5 resets
assert.equal(nextAlertState("low", 18.4, L), "low")
assert.equal(nextAlertState("low", 18.5, L), "normal")
assert.equal(nextAlertState("high", 10, L), "low")           // straight across is a new crossing
assert.equal(nextAlertState("low", 35, L), "high")
assert.equal(nextAlertState("high", 31, { low: 18, high: 35 }), "normal") // limit raised mid-alert
assert.equal(nextAlertState("normal", 31, { low: 18, high: 35 }), "normal")
```

- [ ] **Step 2: Write `scripts/check-readings.ts`.**

```ts
assert.deepEqual(parseReading({ temperature: 24.5 }), { temperature: 24.5 })
assert.deepEqual(parseReading({ temperature: -40 }), { temperature: -40 })
assert.deepEqual(parseReading({ temperature: 85 }), { temperature: 85 })
for (const bad of [null, undefined, "24.5", [], {}, { temperature: "24.5" }, { temperature: null },
                   { temperature: NaN }, { temperature: Infinity }, { temperature: -40.1 }, { temperature: 85.1 }])
  assert.ok("error" in parseReading(bad), JSON.stringify(bad))
assert.deepEqual(parseLimits("18", "30"), { low: 18, high: 30 })
assert.deepEqual(parseLimits(" 17.5 ", "29"), { low: 17.5, high: 29 })
for (const [lo, hi] of [["30", "18"], ["20", "20"], ["", "30"], ["abc", "30"], ["18", null], ["-50", "30"], ["18", "90"]])
  assert.ok("error" in parseLimits(lo, hi), `${lo}/${hi}`)
assert.equal(parseRange("7d"), "7d")
assert.equal(parseRange("1y"), "24h")
assert.equal(parseRange(undefined), "24h")
```

  Limits must also be within [TEMP_MIN, TEMP_MAX]. Error strings are short, in sentence case, and name the problem, for example `"Low must be below high."` and `"temperature must be a number between -40 and 85"`.
- [ ] **Step 3: Run the checks to see them fail.** Run `npx tsx scripts/check-alerts.ts` and `npx tsx scripts/check-readings.ts`. Expected: they fail on the missing module.
- [ ] **Step 4: Implement `nextAlertState`, `parseReading`, `parseLimits`, and `parseRange`.**
  - `nextAlertState`: first, if temperature > high, return `high`; if temperature < low, return `low`. Otherwise, if state is `high` and temperature > high − RESET_BUFFER, return `high`. If state is `low` and temperature < low + RESET_BUFFER, return `low`. Otherwise return `normal`.
  - `parseLimits`: trim strings, and reject the empty string before calling `Number()` (because `Number("") === 0`).
- [ ] **Step 5: Run the checks to see them pass.** Run `npm run check`. Expected: no output, exit 0.
- [ ] **Step 6: Commit** with `git commit -m "feat: alert and reading rules"`.

### Task 4: Ingest endpoint and alert email

**Files:**
- Create: `lib/device-auth.ts`, `lib/email.ts`, `lib/ingest.ts`, `app/api/readings/route.ts`
- Test: `scripts/check-email.ts`

**Interfaces:**
- Consumes: `nextAlertState`, `AlertState`, and `parseReading` from Task 3, and the tables from Task 2.
- Produces:
  - `isDeviceAuthorized(req: Request): boolean`. Copy crowd's `hasBearer` with `process.env.DEVICE_KEY`, and return false when it's unset.
  - `alertEmail(a: { direction: "high" | "low"; temperature: number; limit: number; at: Date }, timeZone: string): { subject: string; text: string }`. This is pure.
  - `sendAlertEmail(a): Promise<boolean>`. It never throws. It returns false when `RESEND_API_KEY`, `ALERT_EMAIL_FROM`, or `ALERT_EMAIL_TO` is missing, when `fetch` throws, or when the response is not ok. It logs the reason with `console.error`.
  - `getSettings(): Promise<{ lowLimit: number; highLimit: number; alertState: AlertState }>`. It runs `insert … values (id 1) on conflict do nothing`, then selects. Put it in `lib/ingest.ts`; Task 6 reuses it.
  - `recordReading(temperature: number): Promise<void>`

- [ ] **Step 1: Write `scripts/check-email.ts`.**

```ts
const at = new Date("2026-11-30T07:05:00Z")
const e = alertEmail({ direction: "high", temperature: 31.2, limit: 30, at }, "Asia/Jakarta")
assert.equal(e.subject, "Room temperature above 30°C: 31.2°C")
assert.match(e.text, /14:05/)          // formatted in ALERT_TIMEZONE, not UTC
assert.match(e.text, /30°C/)
const low = alertEmail({ direction: "low", temperature: 17.5, limit: 18, at }, "UTC")
assert.equal(low.subject, "Room temperature below 18°C: 17.5°C")
assert.match(low.text, /07:05/)
```

- [ ] **Step 2: Run the check to see it fail.** Run `npx tsx scripts/check-email.ts`. Expected: it fails.
- [ ] **Step 3: Implement `alertEmail`** using `Intl.DateTimeFormat` with `timeZone`, and `sendAlertEmail` as `POST https://api.resend.com/emails` with `{ from, to, subject, text }` and `Authorization: Bearer RESEND_API_KEY`. `ALERT_TIMEZONE` defaults to `"UTC"`.
- [ ] **Step 4: Run the check to see it pass.** Run `npm run check`. Expected: it passes.
- [ ] **Step 5: Implement `recordReading`** in `lib/ingest.ts`:
  1. Insert the reading.
  2. Call `getSettings()` and compute `next = nextAlertState(...)`. If `next === alertState`, return.
  3. Compare-and-swap: `update settings set alert_state = next where id = 1 and alert_state = <old> returning id`. If no row comes back, another request won; return.
  4. If `next !== "normal"`, insert an alert with the limit that was crossed, call `sendAlertEmail`, and if it returned true, set `emailSent = true`.
- [ ] **Step 6: Implement `POST` in `app/api/readings/route.ts`.**
  - Unauthorized → `401 {"error":"Unauthorized"}`.
  - `req.json()` throws → `400 {"error":"Body must be JSON like {\"temperature\": 24.5}"}`.
  - `parseReading` error → `400 {"error": …}`.
  - Otherwise `await recordReading(...)` → `201 {"ok":true}`.
  - Add `proxy.ts`, which leaves `/api/readings` open for now. Task 5 adds the session gate.
- [ ] **Step 7: Verify with curl** (`npm run dev`, `K=` the `DEVICE_KEY` from `.env`):
  - No header → 401.
  - Wrong key → 401.
  - `-d 'oops'` → 400.
  - `-d '{"temperature":"24.5"}'` → 400.
  - `-d '{"temperature":99}'` → 400.
  - `-d '{"temperature":24}'` → 201.
  - Then send `{"temperature":31}` five times **in parallel** (`for i in 1 2 3 4 5; do curl … & done; wait`). Expected: exactly **one** new row in `alerts`, and `settings.alert_state = 'high'`.
  - Then send `29.8` → still `high`. Then `29.5` → `normal`. Then `31` → a second alert row.
- [ ] **Step 8: Verify that email failures don't block readings.** With `RESEND_API_KEY` unset, send `{"temperature":10}`. Expected: 201, a new `low` alert with `email_sent = false`, and an error in the server log. If the owner has given a real Resend key, repeat with it and confirm the email arrives and `email_sent = true`.
- [ ] **Step 9: Commit** with `git commit -m "feat: readings endpoint with one-email-per-crossing alerts"`.

### Task 5: Login

**Files:**
- Create: `lib/password.ts`, `scripts/hash-password.ts`, `lib/login-limit.ts`, `lib/auth.ts`, `lib/actions/auth.ts`, `app/api/auth/[...nextauth]/route.ts`, `app/(auth)/login/page.tsx`
- Modify: `proxy.ts`
- Test: `scripts/check-password.ts`

**Interfaces:**
- Consumes: the `loginAttempts` table.
- Produces:
  - `hashPassword(pw: string): Promise<string>` returns `scrypt:<16-byte salt hex>:<64-byte key hex>`.
  - `verifyPassword(pw: string, stored: string): Promise<boolean>` never throws, and returns false for a malformed `stored`.
  - `isLockedOut(ip: string): Promise<boolean>` is true when there are ≥ 5 rows for that IP in the last 15 minutes.
  - `recordFailedLogin(ip: string): Promise<void>` inserts a row and deletes rows older than 1 day.
  - `clearFailedLogins(ip: string): Promise<void>`
  - `auth`, `signIn`, `signOut`, `handlers` from `@/lib/auth`.
  - `requireSession(): Promise<Session>`, which throws `"Unauthorized"` with no session.
  - Server actions `login(prev, formData): Promise<{ error?: string } | undefined>` and `logout(): Promise<void>`.

- [ ] **Step 1: Write `scripts/check-password.ts`.**

```ts
const h = await hashPassword("correct horse")
assert.match(h, /^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/)
assert.equal(await verifyPassword("correct horse", h), true)
assert.equal(await verifyPassword("correct hors", h), false)
assert.notEqual(await hashPassword("correct horse"), h)          // random salt
for (const bad of ["", "scrypt", "scrypt:zz:zz", "bcrypt:aa:bb", h + "00"])
  assert.equal(await verifyPassword("correct horse", bad), false, bad)
```

  Wrap these lines in `async function main() { … } main()`. The package isn't ESM, so tsx rejects top-level `await`.
- [ ] **Step 2: Run the check to see it fail.** Run `npx tsx scripts/check-password.ts`. Expected: it fails.
- [ ] **Step 3: Implement `lib/password.ts`** with `crypto.scrypt` (promisified), `randomBytes(16)`, and `timingSafeEqual`. Check the lengths before comparing.
- [ ] **Step 4: Run the check to see it pass.** Run `npm run check`. Expected: it passes.
- [ ] **Step 5: Write `scripts/hash-password.ts`.** It reads the password from a hidden prompt (`node:readline` with the output muted), asks for it twice, and prints the hash and the `.env` line. It never takes the password as a command-line argument, so it can't end up in shell history.
- [ ] **Step 6: Implement `lib/login-limit.ts`** as in the Interfaces block. Attempts made while locked out aren't recorded. Add the comment `// ponytail: lockout ends as the oldest of the 5 failures ages past 15 minutes`.
- [ ] **Step 7: Implement `lib/auth.ts`.** It follows crowd's shape, with Credentials fields `username` and `password`, `session: { strategy: "jwt" }`, and `pages: { signIn: "/login" }`. `authorize`:
  - Get the IP from `(await headers()).get("x-forwarded-for")`, using the first entry, or `"unknown"`.
  - If `isLockedOut(ip)`, throw `class LockedOut extends CredentialsSignin { code = "locked" }`.
  - Compare the username with sha256 + `timingSafeEqual` against `AUTH_USERNAME`, and **always** run `verifyPassword` too, so both checks take the same time.
  - On failure: `recordFailedLogin(ip)` and return null.
  - On success: `clearFailedLogins(ip)` and return `{ id: "owner", name: AUTH_USERNAME }`.
  - The lockout lives here, not in the server action, so a direct POST to `/api/auth/callback/credentials` is limited too.
- [ ] **Step 8: Implement `lib/actions/auth.ts`.**
  - `login`: copy crowd's shape. On `CredentialsSignin` with `code === "locked"`, return `"Too many attempts. Try again in 15 minutes."`. On any other `AuthError`, return `"Wrong username or password."`.
  - `logout`: calls `signOut({ redirectTo: "/login" })`.
- [ ] **Step 9: Build the login page** following crowd's `app/(auth)/login/page.tsx`: a username input (`autoComplete="username"`) and a password input (`autoComplete="current-password"`). The thermometer icon replaces `Users`.
- [ ] **Step 10: Update `proxy.ts`** to the crowd shape. `/login`, `/api/auth/*`, and `/api/readings` are open; everything else redirects to `/login` without a session; a signed-in user visiting `/login` goes to `/`.
- [ ] **Step 11: Verify in the browser and with curl.**
  - Set `.env` with `npm run hash-password`.
  - `/` redirects to `/login`.
  - The wrong password shows the generic error.
  - The right login lands on `/`, and logging out returns to `/login`.
  - Five wrong attempts, then the right password, shows the lockout message. Rows exist in `login_attempts`.
  - Clear them, log in, and `login_attempts` for that IP is empty.
  - `curl` to `/api/readings` with the device key still returns 201 without any session.
- [ ] **Step 12: Commit** with `git commit -m "feat: single-user login with per-IP lockout"`.

### Task 6: Dashboard

**Files:**
- Create: `lib/dashboard.ts`, `lib/actions/limits.ts`, `app/page.tsx` (replace the placeholder), `components/current-card.tsx`, `components/limits-form.tsx`, `components/temp-chart.tsx`, `components/alerts-list.tsx`, `components/local-time.tsx`, `components/auto-refresh.tsx`, `components/theme-toggle.tsx`, `db/seed.ts`

**Interfaces:**
- Consumes: `getSettings` (Task 4), `parseLimits`, `parseRange`, `RANGES`, and `Range` (Task 3), `requireSession` and `logout` (Task 5).
- Produces:
  - `getLatestReading(): Promise<{ temperature: number; receivedAt: Date } | null>`
  - `getChart(range: Range): Promise<{ t: string /* ISO */; temperature: number }[]>`. In SQL: `date_bin(make_interval(mins => bucketMinutes), received_at, timestamptz '2000-01-01')`, `avg(temperature)`, `where received_at > now() - make_interval(hours => hours)`, grouped and ordered by bucket.
  - `getRecentAlerts(limit = 10)`: newest first.
  - `saveLimits(prev, formData): Promise<{ error?: string; ok?: boolean }>`. It calls `requireSession()`, then `parseLimits(formData.get("low"), formData.get("high"))`, updates `settings`, and calls `revalidatePath("/")`.

- [ ] **Step 1: Implement `lib/dashboard.ts` and `lib/actions/limits.ts`.**
- [ ] **Step 2: Write `db/seed.ts`.**
  - Refuse (exit 1 with a message) if `readings` isn't empty.
  - Otherwise make sure the settings row exists and insert 30 days of readings every 5 minutes (about 8,640 rows, in batches of 1,000). Use a daily sine wave between 21 °C and 31 °C plus ±0.3 noise, so the graph shows crossings.
  - Run it with `npm run db:seed`.
- [ ] **Step 3: Build the page** (layout A, one column, a server component, `searchParams.range` through `parseRange`):
  - Header: app name, `ThemeToggle`, and a log-out button (a form posting to `logout`).
  - `CurrentCard`: the big temperature, "x minutes ago" (date-fns `formatDistanceToNowStrict`), and a badge for In range / Above high / Below low based on `alertState`. With no reading yet, it shows the empty state "No readings yet. Send one with the curl command in the README."
  - `LimitsForm` (client): `useActionState(saveLimits)` with low and high number inputs (`step="0.1"`), and a sonner toast for success or the returned error.
  - `TempChart` (client): the shadcn `ChartContainer` + Recharts `LineChart`, with dashed `ReferenceLine`s at low and high, and the x-axis and tooltip formatted in the browser's local time. Range links `?range=24h|7d|30d` show the active state. With no points, it shows "No readings in this period."
  - `AlertsList`: direction icon, temperature, limit, `LocalTime`, and an "Email sent" or "Email failed" badge. Empty state: "No alerts yet."
  - `LocalTime` (client): formats the ISO time with `toLocaleString()` and `suppressHydrationWarning`.
  - `AutoRefresh` (client): calls `router.refresh()` every 60 s.
- [ ] **Step 4: Polish the design.** Invoke the `impeccable:frontend-design` skill and give the page a deliberate visual design: its own palette in `globals.css` for light and dark, type scale, spacing, and a mobile layout at 375 px. The owner explicitly handed polish to the builder.
- [ ] **Step 5: Verify with the seeded data.** Run `npm run db:seed` and `npm run dev`, then log in.
  - Each of 24h, 7d and 30d draws a line with the dashed limits.
  - Saving 20/28 shows a toast and moves the lines.
  - Saving 30/18 shows "Low must be below high." and nothing changes.
  - A curl reading appears within 60 s without a manual reload.
  - Check light and dark mode and a 375 px wide window.
- [ ] **Step 6: Verify the empty state** (Review Focus 5). Against an empty database (a new Neon branch, or truncate the four tables and delete the settings row), load `/`. Expected: the empty states show, the limits show 18/30, and nothing crashes.
- [ ] **Step 7: Verify the code.** Run `npm run lint` and `npm run build`. Expected: both are clean.
- [ ] **Step 8: Commit** with `git commit -m "feat: dashboard with chart, limits and alerts"`.

### Task 7: Documentation

**Files:**
- Create: `README.md`, `docs/esp32-integration.md`, `CLAUDE.md` (`@AGENTS.md` plus a short layout map like crowd's)

- [ ] **Step 1: Write `docs/esp32-integration.md`.** It must stand on its own: the owner will paste it into a fresh Claude chat with no access to this repo. It covers:
  - The device's job: read the room temperature in °C and POST it about every 60 s.
  - `POST https://<your-app>.vercel.app/api/readings` with the headers `Authorization: Bearer <DEVICE_KEY>` and `Content-Type: application/json`, and the body `{"temperature": 24.5}`, a JSON number in [−40, 85].
  - A response table showing what the device should do for each code: `201` done; `400` fix the payload and don't retry; `401` the key is wrong, so don't retry; `5xx` or a network error, retry with backoff on the next cycle.
  - HTTPS is required, so the device needs a TLS client. Name the options: for example `WiFiClientSecure` with a root CA, or `setInsecure()` for a quick test only.
  - The device needs no clock, no alert logic and no limits; the site does all of that.
  - Where the URL and key come from, and that the key must not be committed to a public repo.
  - curl examples for each response.
  - Left to the firmware author: sensor, wiring, Wi-Fi reconnects, and Arduino vs ESP-IDF.
- [ ] **Step 2: Write `README.md`.**
  - What it is.
  - Local setup: `.env` from `.env.example`, `npm run hash-password`, `db:migrate`, `db:seed`, `npm run dev`.
  - Sending a test reading with curl.
  - `npm run check`.
  - Deploying to Vercel + Neon step by step: create the Neon project, import the repo in Vercel, set every environment variable, run `npm run db:migrate` against the production `DATABASE_URL`, and put the deployed URL and `DEVICE_KEY` into the ESP32.
  - The Resend caveat about verified domains.
  - A link to `docs/esp32-integration.md`.
- [ ] **Step 3: Verify the README.** Follow it from a fresh clone in a scratch directory, up to `npm run dev` serving the login page. Fix any step that's wrong.
- [ ] **Step 4: Commit** with `git commit -m "docs: README and ESP32 integration guide"`.
