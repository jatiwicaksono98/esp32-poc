"use server"

import { AuthError, CredentialsSignin } from "next-auth"
import { signIn, signOut } from "@/lib/auth"

export async function login(_prev: { error?: string } | undefined, formData: FormData) {
  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirectTo: "/",
    })
  } catch (e) {
    if (e instanceof CredentialsSignin && e.code === "locked") {
      return { error: "Too many attempts. Try again in 15 minutes." }
    }
    if (e instanceof AuthError) return { error: "Wrong username or password." }
    throw e // the redirect after a successful sign-in
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" })
}
