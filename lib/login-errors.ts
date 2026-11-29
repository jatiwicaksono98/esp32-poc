import { AuthError, CredentialsSignin } from "next-auth"

// What the login form shows. Only a real credentials rejection says "wrong password";
// anything else (database down, misconfiguration) says so, or it reads like a typo.
export function loginErrorMessage(e: unknown): string | null {
  if (e instanceof CredentialsSignin) {
    return e.code === "locked" ? "Too many attempts. Try again in 15 minutes." : "Wrong username or password."
  }
  if (e instanceof AuthError) return "Couldn't sign in right now. Try again in a moment."
  return null
}
