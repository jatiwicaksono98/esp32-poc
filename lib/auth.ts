import NextAuth, { CredentialsSignin } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { createHash, timingSafeEqual } from "crypto"
import { verifyPassword } from "@/lib/password"
import { clearFailedLogins, isLockedOut, recordFailedLogin } from "@/lib/login-limit"

class LockedOut extends CredentialsSignin {
  code = "locked"
}

const sha = (s: string) => createHash("sha256").update(s).digest()

// Vercel sets x-forwarded-for; the first entry is the client.
const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown"

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username" },
        password: { label: "Password", type: "password" },
      },
      // The lockout lives here, not in the login action, so a direct POST to
      // /api/auth/callback/credentials is limited too.
      async authorize(credentials, request) {
        const ip = clientIp(request)
        if (await isLockedOut(ip)) throw new LockedOut()

        const username = String(credentials?.username ?? "")
        const password = String(credentials?.password ?? "")
        const expected = process.env.AUTH_USERNAME
        // Both checks always run, so a wrong username takes as long as a wrong password.
        const userOk = !!expected && timingSafeEqual(sha(username), sha(expected))
        const passOk = await verifyPassword(password, process.env.AUTH_PASSWORD_HASH ?? "")
        if (!userOk || !passOk) {
          await recordFailedLogin(ip)
          return null
        }
        await clearFailedLogins(ip)
        return { id: "owner", name: expected }
      },
    }),
  ],
})

export async function requireSession() {
  const session = await auth()
  if (!session) throw new Error("Unauthorized")
  return session
}
