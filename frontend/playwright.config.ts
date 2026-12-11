import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  use: { baseURL: "http://127.0.0.1:8088", trace: "retain-on-failure" },
  webServer: {
    command: "go -C ../backend run ./cmd/api",
    url: "http://127.0.0.1:8088/api/bootstrap",
    timeout: 120000,
    reuseExistingServer: false,
    env: {
      ROLEPREP_ADDR: "127.0.0.1:8088",
      ROLEPREP_DB: `../.sqlite/roleprep-e2e-${process.pid}.db`,
      ROLEPREP_DEMO: "true",
      ROLEPREP_ENCRYPTION_KEY: Buffer.alloc(32, 9).toString("base64"),
    },
  },
});
