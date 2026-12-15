import NextAuth from "next-auth"
import { NextResponse } from "next/server"
import { authConfig } from "@/lib/auth.config"

const isDevelopment = process.env.NODE_ENV === "development"
const REPORT_URI = "https://reportd.natwelch.com/report/etu-web"

function contentSecurityPolicy(nonce: string) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https://storage.googleapis.com",
    `connect-src 'self' https://reportd.natwelch.com${isDevelopment ? " ws: wss:" : ""}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    `report-uri ${REPORT_URI}`,
    "report-to default",
  ].join("; ")
}

const { auth } = NextAuth(authConfig)

export const proxy = auth((request) => {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64")
  const csp = contentSecurityPolicy(nonce)
  // Next.js reads the nonce from the request CSP header and adds it to its own scripts.
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-nonce", nonce)
  requestHeaders.set("Content-Security-Policy", csp)
  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set("Content-Security-Policy", csp)
  return response
})

export default proxy

export const config = {
  matcher: [
    {
      source:
        "/((?!api/|_next/static/|_next/image$|_next/image/|favicon\\.ico$|icon\\.svg$|apple-icon\\.png$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
}
