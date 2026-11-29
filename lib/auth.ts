import NextAuth, { CredentialsSignin } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { createHash, timingSafeEqual } from "crypto"
import { verifyPassword } from "@/lib/password"
import { clearLoginAttempts, registerLoginAttempt } from "@/lib/login-limit"
import { lockoutKey } from "@/lib/login-limit-key"

class LockedOut extends CredentialsSignin {
  code = "locked"
}

const sha = (s: string) => createHash("sha256").update(s).digest()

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
        const key = lockoutKey(request.headers.get("x-forwarded-for"))
        if (await registerLoginAttempt(key)) throw new LockedOut()

        const username = String(credentials?.username ?? "")
        const password = String(credentials?.password ?? "")
        const expected = process.env.AUTH_USERNAME
        // Both checks always run, so a wrong username takes as long as a wrong password.
        const userOk = !!expected && timingSafeEqual(sha(username), sha(expected))
        const passOk = await verifyPassword(password, process.env.AUTH_PASSWORD_HASH ?? "")
        if (!userOk || !passOk) return null
        await clearLoginAttempts(key)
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
