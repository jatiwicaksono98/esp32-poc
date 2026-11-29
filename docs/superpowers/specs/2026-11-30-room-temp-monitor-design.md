# Room Temperature Monitor — Design

Date: 2026-11-30

## Intent

A personal website for one ESP32 in one room. The ESP32 pushes room temperature readings to the site. The site logs them, graphs them, and emails the owner once when the temperature crosses a high or low limit the owner set in the app.

The ESP32 hasn't arrived yet, so this project is the site only. The device contract below is what the firmware will target later; until then, readings are sent by hand with `curl`.

## Goals

- Accept temperature readings from the ESP32 over HTTPS, authenticated with a device key.
- Store every reading with a timestamp.
- One dashboard page showing: current temperature + how long ago it arrived, a graph (24h / 7d / 30d) with the high/low limits drawn as dashed lines, inputs to set the limits, and a list of recent alerts.
- One email per crossing (see Alert rules).
- Single-user login with username + password, done securely.
- Polished UI. The owner explicitly handed visual polish to the builder ("use your UI/UX design skills").

## Non-goals

- ESP32 firmware.
- Deploying. The owner deploys to Vercel themselves; the job ends at "works locally and is ready to deploy".
- Multiple devices, rooms, or users. No sign-up page.
- Deleting or rolling up old readings.
- A "sensor went silent" alert.
- A separate settings page (owner was shown a two-page layout and the one-page layout was chosen).

## Anti-goals

- Repeated emails while the temperature stays out of range. The owner wants one email per crossing, not one per reading.
- Anyone other than the owner being able to see the dashboard, change limits, or post readings.
- A plain-text password stored anywhere.

## Constraints

- **Stack:** the owner's existing stack, same versions as their "crowd" project: Next.js 16.2.9, React 19.2.4, Drizzle ORM 0.45 + drizzle-kit 0.31 on Neon (`@neondatabase/serverless`), NextAuth v5 beta, shadcn (radix-ui, Tailwind v4, lucide-react, sonner, next-themes), date-fns, TypeScript. Same `db:*` npm scripts with `dotenv-cli`.
- **Email:** Resend.
- **Hosting:** Vercel + Neon *(my call; the owner didn't object)*.
- The repo (`esp32-poc`) is empty. Scaffold the Next.js app at the repo root.
- Add `.superpowers/` to `.gitignore`.

## How it works (decided)

### Device contract

`POST /api/readings`

- Header: `Authorization: Bearer <DEVICE_KEY>`
- Body: `{"temperature": 24.5}` (degrees Celsius)
- The server stamps the time when the reading is received; the ESP32 doesn't send a timestamp.
- Responses: `201` when saved, `401` for a missing or wrong key (constant-time compare), `400` for a malformed body or a temperature outside −40…85 °C (the operating range of common ESP32 sensors). *(Range is my call.)*
- The site doesn't care how often readings arrive.
- `curl` examples so the owner can test it now.

### Documentation

- **`docs/esp32-integration.md`**: written so the owner can paste it into a fresh Claude conversation when building the firmware, and Claude understands the device's job without seeing this repo. It must stand on its own:
  - what the device has to do (read the room temperature, POST it every so often)
  - the endpoint, header, body, units, valid range, every response code, and what the device should do on each (for example retry on network errors or 5xx, don't retry on 400/401)
  - that HTTPS is required (Vercel), so the ESP32 needs a TLS-capable HTTP client
  - where the URL and device key come from, and that the key must stay secret
  - a reporting interval suggestion (every 60 s)
  - `curl` examples for a good request and each failure response
  - that the site handles timestamps and alerts, so the device doesn't need a clock or any alert logic
  - What it leaves to the firmware author: sensor choice, Wi-Fi handling, and the Arduino vs. ESP-IDF choice.
- **`README.md`**: local setup, generating the password hash, environment variables, database migration and seeding, sending test readings, and step-by-step Vercel + Neon deployment notes for the owner. It includes the Resend caveat: without a verified domain, Resend only delivers to the account's own email address.

### Alert rules

The site keeps an alert state: `normal`, `high`, or `low`.

On each reading:
- above `high` and state isn't `high` → set state `high`, record an alert, send email.
- below `low` and state isn't `low` → set state `low`, record an alert, send email.
- state is `high` and reading ≤ `high − 0.5` → set state `normal`. No email.
- state is `low` and reading ≥ `low + 0.5` → set state `normal`. No email.
- otherwise state stays as it is.

A reading exactly equal to a limit doesn't trigger an alert. The 0.5 °C reset buffer stops sensor wobble around a limit (30.1 → 29.9 → 30.1) from sending an email on every swing (the owner agreed to 0.5 °C). The buffer is a code constant, not a setting. A jump straight from above-high to below-low is a new crossing and emails. Changing the limits doesn't trigger anything by itself; the next reading is checked against the new limits.

The state change must be atomic (for example a conditional `UPDATE … WHERE state <> 'high' RETURNING`), so two readings arriving together can't both send an email.

If Resend fails, the reading and the alert are still saved, the alert is marked "email failed", and the device still gets `201`. The dashboard's alert list shows whether each email was sent.

Email content: direction, the reading, the limit crossed, and the time. The time is formatted in `ALERT_TIMEZONE` (an IANA name such as `Asia/Jakarta`, defaulting to UTC), because the server runs in UTC. *(My call.)*

### Limits

- Set from the dashboard, saved to the database. Validation: both are numbers and low < high.
- Defaults before the owner sets them: low 18 °C, high 30 °C *(my call)*.

### Login

- NextAuth v5 Credentials provider, one user. No users table.
- Env vars: `AUTH_USERNAME`, `AUTH_PASSWORD_HASH`, `AUTH_SECRET`.
- Hash with Node's built-in `crypto.scrypt` with a random salt, verify with `timingSafeEqual`. No new dependency for hashing. Include a small script (`npm run hash-password`) that prints a hash to paste into `.env` and Vercel.
- Brute-force protection stored in the database, not in memory (serverless instances don't share memory): after 5 failed attempts in 15 minutes **from the same IP**, refuse logins from that IP for 15 minutes. The IP comes from the `x-forwarded-for` header that Vercel sets. *(My call: counting per IP means a stranger can't lock the owner out. One shared counter would let anyone lock the owner out for good by sending 5 bad attempts every 15 minutes. The numbers are my call too.)*
- Error message doesn't reveal whether the username or the password was wrong.
- JWT session in an httpOnly, secure cookie (NextAuth default).
- Everything except the login page, the NextAuth routes, and `POST /api/readings` requires a session. Server actions/route handlers that change limits check the session themselves too, not just the route guard.

### Data (shape, not final schema)

- **readings**: id, temperature (°C), received_at.
- **settings**: a single row with low_limit, high_limit, alert_state.
- **alerts**: id, direction (high/low), temperature, limit at the time, created_at, email_sent.
- **login_attempts** (or equivalent): enough to enforce the lockout above.

### Dashboard (layout A from the mockup)

One page, top to bottom:
- Header: app name, theme toggle, log out.
- Current temperature card: big number, "x minutes ago" (date-fns), and an in-range / above / below indicator. Empty state when there are no readings yet, pointing to the curl example.
- Limits card: low and high inputs plus Save, with a sonner toast on save or validation error.
- Graph with 24h / 7d / 30d toggle; high and low limits drawn as dashed reference lines.
- Recent alerts list: direction, temperature, time, email sent or failed.

Times show in the browser's local time zone.

### Environment variables

`DATABASE_URL`, `AUTH_SECRET`, `AUTH_USERNAME`, `AUTH_PASSWORD_HASH`, `DEVICE_KEY`, `RESEND_API_KEY`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO`, `ALERT_TIMEZONE`. Commit an `.env.example` with a comment on every variable: what it's for, where to get it (Neon dashboard, Resend dashboard, `npm run hash-password`, `openssl rand` for secrets), and an example value. The owner will fill it in from this file alone. The stack versions and `db:*` scripts can be copied from `../crowd`.

## Left to the builder

- Chart implementation. The shadcn chart component (which brings in Recharts) is the natural fit for this stack.
- Calling Resend through its SDK or plain `fetch` to its REST API.
- Downsampling for longer ranges (30 days of per-minute readings is ~43k points; average into buckets on the server so the chart gets a few hundred points).
- Whether the dashboard auto-refreshes or polls; a refresh every minute or so is plenty.
- Exact schema, file layout, and visual design. Check current Next.js 16 and NextAuth v5 docs for route-guard conventions (Next 16 renamed `middleware` to `proxy`).
- A seed script with fake readings so the graph can be checked before the ESP32 exists.
