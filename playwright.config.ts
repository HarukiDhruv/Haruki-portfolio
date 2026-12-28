import { defineConfig } from '@playwright/test'

const port = Number(process.env.PORTFOLIO_TEST_PORT ?? 4178)

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45_000,
  use: {
    baseURL: 'http://127.0.0.1:' + port,
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    viewport: { width: 1280, height: 900 },
    launchOptions: { args: ['--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --bypass-lock --host 127.0.0.1 --strictPort --port ' + port,
    url: 'http://127.0.0.1:' + port,
    reuseExistingServer: false,
  },
})


