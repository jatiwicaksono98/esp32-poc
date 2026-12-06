# ESP32 integration guide

This document is everything the ESP32 firmware needs to know to report room temperature to the
Room Temp website. It is written to stand on its own: you can hand it to someone (or an AI
assistant) who has never seen the website's code.

## What the device does

1. Read the room temperature in **degrees Celsius**.
2. Send it to the website with one HTTPS POST request.
3. Wait about **60 seconds** and repeat.

That is the whole job (showing alerts on the device is optional, see below). The website does everything else:

- It stamps the time when each reading arrives, so **the device needs no clock** (no NTP needed).
- It stores the readings and draws the graph.
- It compares each reading with the owner's high/low limits and sends the alert email. **The device
  needs no limits or alert logic of its own.** Limits are changed on the website, never in
  firmware; each reply tells the device the current ones.

## The request

```
POST https://<your-app>.vercel.app/api/readings
Authorization: Bearer <DEVICE_KEY>
Content-Type: application/json

{"temperature": 24.5}
```

| Part | Rule |
| --- | --- |
| URL | The deployed site's address + `/api/readings`. HTTPS only. |
| `Authorization` | The word `Bearer`, one space, then the device key. Exact match, case-sensitive. |
| `Content-Type` | `application/json` |
| Body | A JSON object with one field, `temperature`. |
| `temperature` | A JSON **number** (not a string: `24.5`, not `"24.5"`), in °C, between **-40 and 85** inclusive. Decimals are fine. |

Don't send other fields; they're ignored. Don't send a timestamp.

## Responses and what the device should do

| Status | Body | Meaning | Device should |
| --- | --- | --- | --- |
| `201` | `{"ok":true,"alert":"normal","low":18,"high":30}` | Saved. `alert` is the alert state after this reading (`normal`, `high` or `low`); `low`/`high` are the owner's current limits. | Optionally show the alert on the device. Wait for the next cycle. |
| `400` | `{"error":"..."}` | The body is wrong (not JSON, not a number, out of range). The message says what. | Log it and **don't retry this reading**. It's a firmware or sensor bug; resending the same body fails again. A reading outside -40…85 usually means the sensor is disconnected (for example, a DS18B20 returns -127 or 85 on error). |
| `401` | `{"error":"Unauthorized"}` | The key is missing or wrong. | Log it and **don't retry** until the key is fixed. Retrying won't help. |
| `5xx`, timeout, or no connection | — | The website or the network had a problem. | Drop or keep the reading, then try again on the next cycle. Don't retry in a tight loop; if several cycles fail in a row, back off (for example 1, 2, 5 minutes). |

Use a request timeout of around 10–15 seconds. One reading per minute is plenty; the website doesn't
care about the exact interval, and gaps (for example after a Wi-Fi drop) are fine.

## Showing alerts on the device (optional)

The `201` reply tells the device the alert state and the current limits, so it can blink an LED or
show a warning without any logic of its own. The device learns about a change at its next reading
(up to a minute later). To keep warning while offline, it can apply the website's rule itself
using the last limits it received:

- above `high` → `high`; below `low` → `low` (a reading equal to a limit is inside)
- once in `high`, it stays `high` until the temperature is at or below `high − 0.5`; likewise `low`
  stays until at or above `low + 0.5`

Older firmware that only checks for `201` keeps working: the extra fields are additions.

## Commands from the website (optional)

The dashboard's **Chirp** button asks the device to play a sound. The website can't reach the
device (it sits behind the home router), so the device asks for its commands:

```
POST https://<your-app>.vercel.app/api/commands
Authorization: Bearer <DEVICE_KEY>
```

No body. Reply `200 {"commands":["chirp"]}`, or `{"commands":[]}` when there is nothing to do.

- Collecting removes the commands, so each one runs once. Each tap is one entry: three taps
  between two polls arrive as `["chirp","chirp","chirp"]`. At most 5 come per poll; extra taps
  are dropped, so play them all.
- Commands not collected within 2 minutes are dropped, so a device that was offline doesn't
  chirp at a surprise moment later.
- Poll every few seconds (the firmware uses 5 s); that is the delay between the tap and the sound.
  On `401`, stop polling (same as readings); on other failures, poll less often until it works.
- Ignore commands you don't know: new ones may be added later.

### The AC setting

Every reply also carries the AC setting the owner wants:

```
{"commands":[],"ac":{"version":7,"power":true,"mode":"cool","temp":22,"fan":5}}
```

| Field | Meaning |
| --- | --- |
| `version` | Goes up by one every time the owner presses Turn on / Turn off. `0` means never set. |
| `power` | `true` on, `false` off |
| `mode` | `cool`, `dry`, `fan` or `auto` |
| `temp` | Whole °C, 18–32 |
| `fan` | `0` = auto, `1`–`5` (`5` = max) |

When `version` is newer than the last one the device sent, the device sends the whole setting to
the AC over IR (the owner's Daikin uses the DAIKIN216 protocol), saves that version so a reboot
doesn't resend it, and reports it in the body of its next poll:

```
POST /api/commands
Authorization: Bearer <DEVICE_KEY>
Content-Type: application/json

{"acApplied": 7}
```

The dashboard shows "sent to the AC" once the reported version catches up, or "waiting for the
robot" until then. A body is optional; without one nothing is reported.

## HTTPS

The website runs on Vercel, which serves HTTPS only. The device needs a TLS-capable HTTP client:

- **Arduino core:** `WiFiClientSecure` + `HTTPClient`. Either give it the root CA certificate that
  Vercel's certificate chains to (the proper way), or call `client.setInsecure()`, which skips
  certificate checking. `setInsecure()` is fine for a first test, but it lets anyone on the network
  impersonate the site and capture the key, so don't leave it in for good.
- **ESP-IDF:** `esp_http_client` with the certificate bundle (`crt_bundle_attach`), which already
  trusts the common root CAs.

## Where the URL and key come from

- **URL:** the site's address in the Vercel dashboard (for example `https://room-temp-abc.vercel.app`),
  plus `/api/readings`.
- **Key:** the `DEVICE_KEY` environment variable set on the website (Vercel → Project → Settings →
  Environment Variables). The firmware must use exactly the same value.

The key is a password. Keep it out of any public repository: put it in a `secrets.h` that is
git-ignored, or in NVS/config. If it leaks, change `DEVICE_KEY` on Vercel, redeploy, and update the
firmware.

## Testing without the device

These `curl` commands do exactly what the firmware should do. Set the two variables first:

```bash
URL=https://<your-app>.vercel.app/api/readings   # or http://localhost:3000/api/readings when running locally
KEY=<DEVICE_KEY>
```

A good reading → `201 {"ok":true}`:

```bash
curl -i -X POST "$URL" -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d '{"temperature": 24.5}'
```

Wrong or missing key → `401`:

```bash
curl -i -X POST "$URL" -H "Authorization: Bearer wrong" -H "Content-Type: application/json" -d '{"temperature": 24.5}'
```

Temperature as a string → `400 {"error":"temperature must be a number between -40 and 85"}`:

```bash
curl -i -X POST "$URL" -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d '{"temperature": "24.5"}'
```

Out of range → `400` (same message):

```bash
curl -i -X POST "$URL" -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d '{"temperature": -127}'
```

Not JSON → `400 {"error":"Body must be JSON like {\"temperature\": 24.5}"}`:

```bash
curl -i -X POST "$URL" -H "Authorization: Bearer $KEY" -H "Content-Type: application/json" -d 'hello'
```

To test an alert email, send a reading above the high limit shown on the dashboard. You get one
email when it crosses. You get the next one only after the temperature has come back at least 0.5 °C
inside the limit and then crossed again.

## Left to the firmware author

- Which sensor (DHT22, DS18B20, BME280, SHT31, …) and how it's wired.
- Wi-Fi setup and reconnecting after drops.
- Arduino core or ESP-IDF.
- Whether to average a few sensor samples before sending (optional; the website averages for the
  graph anyway).
- Deep sleep or always-on.
