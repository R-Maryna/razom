import { defineConfig, devices } from '@playwright/test';

// Окремий порт, щоб тести не конфліктували з `npm run dev` на 3000.
const baseURL = 'http://localhost:3101';

// Інший Chromium замість завантаженого Playwright, наприклад у хмарному середовищі.
const launchOptions = { executablePath: process.env.PW_CHROMIUM_PATH || undefined };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL, locale: 'uk-UA', timezoneId: 'Europe/Kyiv', trace: 'retain-on-failure', launchOptions },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 320, height: 720 } } },
  ],
  webServer: {
    command: 'npm run dev -- --port 3101', url: baseURL,
    reuseExistingServer: false,
    // Ці тести перевіряють гостя без бази, незалежно від локальних .env-файлів.
    env: { NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '', NEXT_DIST_DIR: '.next/e2e', NEXT_TELEMETRY_DISABLED: '1' },
  },
});
