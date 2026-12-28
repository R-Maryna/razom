import { defineConfig, devices } from '@playwright/test';

// Окремий порт, щоб тести не конфліктували з `npm run dev` на 5173.
const baseURL = 'http://localhost:5174';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL, locale: 'uk-UA', timezoneId: 'Europe/Kyiv', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 320, height: 720 } } },
  ],
  webServer: { command: 'npm run dev -- --port 5174 --bypass-lock', url: baseURL, reuseExistingServer: false },
});
