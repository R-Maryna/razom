import { execFileSync } from 'node:child_process';
import { defineConfig, devices } from '@playwright/test';

// Наскрізний вхід через локальний Supabase і Mailpit: `npm run db:start`, потім `npm run test:auth`.
const output = execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const value = (name: string) => output.match(new RegExp(`^${name}="?(.*?)"?$`, 'm'))?.[1] ?? '';
const url = value('API_URL');
if (!url || !['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
  throw new Error('Потрібен запущений локальний Supabase');
}
const baseURL = 'http://localhost:5175';

export default defineConfig({
  testDir: './e2e-auth',
  reporter: 'list',
  workers: 1,
  use: { baseURL, locale: 'uk-UA', timezoneId: 'Europe/Kyiv', ...devices['Desktop Chrome'] },
  webServer: {
    command: 'npm run dev -- --port 5175 --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: value('PUBLISHABLE_KEY'), VITE_APP_URL: baseURL },
  },
});
