import { auth } from "@/lib/auth"
import { NextResponse } from "next/server"

// Everything needs sign-in except /login, NextAuth's own routes, and the device endpoints
// (which check their own Bearer key).
export const proxy = auth((req) => {
  const path = req.nextUrl.pathname
  if (path.startsWith("/api/auth") || path === "/api/readings" || path === "/api/commands") return NextResponse.next()

  const isLoggedIn = !!req.auth
  const isLoginPage = path === "/login"
  if (!isLoggedIn && !isLoginPage) return NextResponse.redirect(new URL("/login", req.url))
  if (isLoggedIn && isLoginPage) return NextResponse.redirect(new URL("/", req.url))
  return NextResponse.next()
})

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
