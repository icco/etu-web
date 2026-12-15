import { test, expect, type APIResponse } from "@playwright/test"

const publicRoutes = ["/", "/login", "/pricing"]
const executableTypes = new Set(["", "text/javascript", "application/javascript", "module"])

function directives(csp: string) {
  return new Map(csp.split(";").map(part => part.trim().split(/\s+/)).map(([name, ...values]) => [name, values]))
}

function nonceOf(response: APIResponse) {
  const csp = response.headers()["content-security-policy"]
  expect(csp, "response has a CSP header").toBeTruthy()
  const scriptSrc = directives(csp).get("script-src") ?? []
  const nonces = scriptSrc.filter(value => value.startsWith("'nonce-")).map(value => value.slice(7, -1))
  expect(nonces).toHaveLength(1)
  return { scriptSrc, nonce: nonces[0] }
}

function executableScriptTags(html: string) {
  return [...html.matchAll(/<script\b([^>]*)>/gi)]
    .map(match => match[1])
    .filter(attrs => executableTypes.has((/\btype="([^"]*)"/i.exec(attrs)?.[1] ?? "").toLowerCase()))
}

for (const route of publicRoutes) {
  test(`${route} sends a fresh nonce that every executable script carries`, async ({ request }) => {
    const seen = new Set<string>()
    for (let i = 0; i < 2; i++) {
      const response = await request.get(route)
      expect(response.status()).toBe(200)
      const { scriptSrc, nonce } = nonceOf(response)
      expect(scriptSrc).not.toContain("'unsafe-inline'")
      expect(scriptSrc).not.toContain("'unsafe-eval'")
      seen.add(nonce)
      const scripts = executableScriptTags(await response.text())
      expect(scripts.length).toBeGreaterThan(0)
      for (const attrs of scripts) {
        expect(/\bnonce="([^"]*)"/.exec(attrs)?.[1], `<script${attrs}>`).toBe(nonce)
      }
    }
    expect(seen.size).toBe(2)
  })
}

test("zod validation runs without CSP violations", async ({ page }) => {
  await page.addInitScript(() => {
    const violations: string[] = []
    Object.assign(window, { __cspViolations: violations })
    document.addEventListener("securitypolicyviolation", (event) => {
      violations.push(`${event.effectiveDirective} ${event.blockedURI} ${event.sourceFile}:${event.lineNumber}`)
    })
  })
  const telemetry: unknown[] = []
  await page.route("**/api/telemetry", async (route) => {
    telemetry.push(route.request().postDataJSON())
    await route.fulfill({ status: 204 })
  })
  await page.goto("/pricing")
  await expect.poll(() => telemetry).toContainEqual({ type: "funnel", event: "pricing_view" })
  await page.evaluate(() => window.dispatchEvent(new ErrorEvent("error", { message: "fictional" })))
  await expect.poll(() => telemetry).toContainEqual({ type: "error", kind: "uncaught", route: "/pricing" })
  expect(await page.evaluate(() => (window as unknown as { __cspViolations: string[] }).__cspViolations)).toEqual([])
})

test("unauthenticated /notes redirects to /login with the callbackUrl", async ({ request, page, baseURL }) => {
  const response = await request.get("/notes?tag=ada", { maxRedirects: 0 })
  expect(response.status()).toBeGreaterThanOrEqual(300)
  expect(response.status()).toBeLessThan(400)
  const location = new URL(response.headers()["location"], baseURL)
  expect(location.pathname).toBe("/login")
  const callback = new URL(location.searchParams.get("callbackUrl") ?? "", baseURL)
  expect(callback.pathname).toBe("/notes")
  expect(callback.searchParams.get("tag")).toBe("ada")

  await page.goto("/notes")
  await expect(page).toHaveURL(/\/login\?callbackUrl=/)
})
