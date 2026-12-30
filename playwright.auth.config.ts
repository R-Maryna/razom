import { execFileSync } from 'node:child_process';
import { defineConfig, devices } from '@playwright/test';

// Наскрізний вхід через локальний Supabase і Mailpit: `npm run db:start`, потім `npm run test:auth`.
const output = execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const value = (name: string) => output.match(new RegExp(`^${name}="?(.*?)"?$`, 'm'))?.[1] ?? '';
const url = value('API_URL');
if (!url || !['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
  throw new Error('Потрібен запущений локальний Supabase');
}
const baseURL = 'http://localhost:3102';
// E2E_PROD=1 — ті самі сценарії проти production-збірки (next build && next start).
const command = process.env.E2E_PROD ? 'npm run build && npm run start -- --port 3102' : 'npm run dev -- --port 3102';
// Інший Chromium замість завантаженого Playwright, наприклад у хмарному середовищі.
const launchOptions = { executablePath: process.env.PW_CHROMIUM_PATH || undefined };

export default defineConfig({
  testDir: './e2e-auth',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  workers: 1,
  use: { baseURL, locale: 'uk-UA', timezoneId: 'Europe/Kyiv', ...devices['Desktop Chrome'], launchOptions },
  webServer: {
    command,
    timeout: 180_000,
    url: baseURL,
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: value('PUBLISHABLE_KEY'),
      NEXT_PUBLIC_APP_URL: baseURL,
      NEXT_DIST_DIR: process.env.E2E_PROD ? '.next/e2e-prod' : '.next/e2e',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  },
});
