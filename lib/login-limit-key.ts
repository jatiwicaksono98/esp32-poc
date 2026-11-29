// What failed logins are counted against: the client IP from x-forwarded-for (Vercel overwrites
// that header, so it can't be spoofed there). IPv6 is counted per /64, because one host or VPS
// usually controls a whole /64 and could otherwise rotate addresses for fresh attempts.
export function lockoutKey(forwardedFor: string | null): string {
  const ip = forwardedFor?.split(",")[0].trim().toLowerCase()
  if (!ip) return "unknown"
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip)
  if (mapped) return mapped[1]
  if (!ip.includes(":")) return ip

  const [head, tail = ""] = ip.split("::")
  const left = head ? head.split(":") : []
  const right = ip.includes("::") && tail ? tail.split(":") : []
  const groups = ip.includes("::") ? [...left, ...Array(8 - left.length - right.length).fill("0"), ...right] : left
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`
}
