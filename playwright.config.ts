import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
    launchOptions: { executablePath: process.env.CHROME_PATH },
  },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173 },
})
