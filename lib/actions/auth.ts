"use server"

import { signIn, signOut } from "@/lib/auth"
import { loginErrorMessage } from "@/lib/login-errors"

export async function login(_prev: { error?: string } | undefined, formData: FormData) {
  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirectTo: "/",
    })
  } catch (e) {
    const error = loginErrorMessage(e)
    if (error) return { error }
    throw e // the redirect after a successful sign-in
  }
}

export async function logout() {
  await signOut({ redirectTo: "/login" })
}
