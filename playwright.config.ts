import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e", timeout: 40_000, workers: 1,
  use: { baseURL: "http://localhost:3187", channel: process.platform === "win32" ? "msedge" : undefined, screenshot: "only-on-failure" },
  webServer: { command: "npx tsx scripts/e2e-server.ts", url: "http://localhost:3187/api/v1/health", timeout: 90_000 },
});
