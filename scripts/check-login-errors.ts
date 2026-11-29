// Run: npx tsx scripts/check-login-errors.ts
// A server failure (e.g. database down) must not be reported as a wrong password.
import assert from "node:assert"
import { CallbackRouteError, CredentialsSignin } from "@auth/core/errors"
import { loginErrorMessage } from "../lib/login-errors"

const locked = new CredentialsSignin()
locked.code = "locked"
assert.equal(loginErrorMessage(locked), "Too many attempts. Try again in 15 minutes.")
assert.equal(loginErrorMessage(new CredentialsSignin()), "Wrong username or password.")
assert.equal(loginErrorMessage(new CallbackRouteError("db down")), "Couldn't sign in right now. Try again in a moment.")
assert.equal(loginErrorMessage(new Error("NEXT_REDIRECT")), null) // not an auth error: rethrown by the caller
