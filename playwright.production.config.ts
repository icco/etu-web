import { defineConfig, devices } from "@playwright/test"

const port = process.env.PLAYWRIGHT_PORT || "3100"
const baseURL = `http://localhost:${port}`

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.production.spec.ts",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "production",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: [
      "pnpm build",
      "cp -R public .next/standalone/",
      "cp -R .next/static .next/standalone/.next/",
      "node .next/standalone/server.js",
    ].join(" && "),
    url: baseURL,
    reuseExistingServer: false,
    timeout: 600_000,
    env: {
      E2E_MOCK: "true",
      GRPC_API_KEY: "test-api-key",
      NEXTAUTH_SECRET: "test-secret-for-e2e",
      AUTH_URL: baseURL,
      NEXT_TELEMETRY_DISABLED: "1",
      PORT: port,
      HOSTNAME: "localhost",
    },
  },
})
