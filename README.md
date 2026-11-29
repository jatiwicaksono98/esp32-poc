# Room Temp

A personal website for one ESP32 in one room. The ESP32 posts the room temperature, the site logs
it and draws a graph, and it emails you **once** when the temperature crosses the high or low limit
you set. It resets after the temperature comes back 0.5 °C inside the limit.

- One page: current temperature, a range rail, your limits, a 24h / 7d / 30d graph, and recent alerts.
- One login (username + password) for you only.
- Firmware guide: **[docs/esp32-integration.md](docs/esp32-integration.md)**. Paste it into a new
  Claude chat when you write the ESP32 code.

Stack: Next.js 16, Drizzle ORM on Neon Postgres, NextAuth v5, shadcn/ui, Tailwind 4, Recharts, Resend.

## Run it locally

Needs Node 20+ and a Neon database.

```bash
npm install
cp .env.example .env          # then fill in every value; each one is explained in the file
npm run hash-password         # prints AUTH_PASSWORD_HASH=… for .env (run in a normal terminal)
npm run db:migrate            # creates the tables
npm run db:seed               # optional: 30 days of fake readings (only works on an empty database)
npm run dev                   # http://localhost:3000
```

Log in with `AUTH_USERNAME` and the password you hashed.

## Send a test reading

```bash
KEY=$(grep ^DEVICE_KEY= .env | cut -d= -f2-)
curl -i -X POST http://localhost:3000/api/readings \
  -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" \
  -d '{"temperature": 24.5}'
```

`201 {"ok":true}` means it was saved. It shows up on the open dashboard within a minute. Send a
value above your high limit to trigger an alert email. All responses are listed in
[docs/esp32-integration.md](docs/esp32-integration.md).

## Checks

```bash
npm run check    # alert rules, validation, password hashing, email text, login errors, range rail
npm run lint
npm run build
```

## Deploy (Vercel + Neon)

1. **Database.** In Neon, create a project (or a `production` branch) for the live site and copy
   its connection string.
2. **Tables.** Run the migration against that database once:
   ```bash
   DATABASE_URL='<production connection string>' npx drizzle-kit migrate
   ```
   Run this again whenever a new file appears in `drizzle/`.
3. **Vercel project.** Push this repo to GitHub, then in Vercel choose **Add New → Project** and
   import it. The defaults (framework Next.js, `npm run build`) are right.
4. **Environment variables.** In Vercel → Project → Settings → Environment Variables, add every
   variable from `.env.example` with production values:
   - `DATABASE_URL`: the production connection string from step 1.
   - `AUTH_SECRET` and `DEVICE_KEY`: new random values (`openssl rand -base64 32`). Don't reuse
     your local ones.
   - `AUTH_USERNAME` and `AUTH_PASSWORD_HASH`: your login.
   - `RESEND_API_KEY`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO`, `ALERT_TIMEZONE`.

   Then redeploy, so the build picks them up.
5. **Check it.** Open the site and log in. Send the curl command above with the Vercel URL and the
   production `DEVICE_KEY`.
6. **ESP32.** Put the Vercel URL and the production `DEVICE_KEY` into the firmware. See
   [docs/esp32-integration.md](docs/esp32-integration.md).

### Resend: who can receive alerts

Until you verify a domain in Resend, you can only send from `onboarding@resend.dev`, and Resend
only delivers to **the email address of your Resend account**. To send to any address or from your
own address, verify a domain in Resend → Domains, then set `ALERT_EMAIL_FROM` to an address on it.

If an email fails, the reading and the alert are still saved. The dashboard marks that alert
**Email failed**, and the reason is in the Vercel function logs.

## Security notes

- The password is stored only as a scrypt hash. After 5 wrong attempts in 15 minutes, logins from
  that IP address (IPv6: that /64 block) are blocked until 15 minutes after the attempts stop.
  Attempts sent all at once are counted too.
- The device endpoint checks `DEVICE_KEY` in constant time. Everything else requires login.
- To change the password, run `npm run hash-password` and replace `AUTH_PASSWORD_HASH` (locally and
  on Vercel, then redeploy).
