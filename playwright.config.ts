import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  timeout: 35000,
  use: {
    baseURL: "http://127.0.0.1:4183",
    browserName: "chromium",
    channel:
      process.env.PLAYWRIGHT_CHANNEL || (process.env.CI ? undefined : "chrome"),
    viewport: { width: 1366, height: 768 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: "npm run preview -- --port 4183 --strictPort",
    url: "http://127.0.0.1:4183/",
    reuseExistingServer: false,
  },
});
