// Run: npm run hash-password
// Prints AUTH_PASSWORD_HASH for .env / Vercel. Reads the password from a hidden prompt so it
// never lands in shell history.
import readline from "node:readline"
import { hashPassword } from "../lib/password"

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
  const r = rl as unknown as { _writeToOutput: (s: string) => void }
  let muted = false
  r._writeToOutput = (s) => { if (!muted) process.stdout.write(s) }
  return new Promise((resolve) => {
    rl.question(question, (answer) => { rl.close(); process.stdout.write("\n"); resolve(answer) })
    muted = true
  })
}

async function main() {
  const pw = await ask("Password: ")
  if (pw.length < 8) throw new Error("Use at least 8 characters.")
  if ((await ask("Again: ")) !== pw) throw new Error("Passwords don't match.")
  console.log(`\nAUTH_PASSWORD_HASH=${await hashPassword(pw)}`)
}
main().catch((e) => { console.error(e.message); process.exit(1) })
