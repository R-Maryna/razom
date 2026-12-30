import type { NextConfig } from 'next';
import { assertNoSecretNames, parseEnv } from './src/lib/env-schema';
import { indexingAllowed, siteUrl } from './src/lib/site';

// Зупиняємо dev/build до того, як помилкове або секретне значення потрапить у bundle.
assertNoSecretNames(Object.keys(process.env).filter((name) => name.startsWith('NEXT_PUBLIC_')));
parseEnv(process.env);
siteUrl();
// Без справжньої адреси canonical і sitemap вели б на localhost.
if (indexingAllowed() && !process.env.APP_SITE_URL) throw new Error('APP_ALLOW_INDEXING=true потребує APP_SITE_URL');

const config: NextConfig = {
  // Окрема тека для тестового сервера, щоб він не конфліктував із `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  devIndicators: false,
  // Metadata завжди в <head>, а не дописується пізніше: так її бачить кожен пошуковик і месенджер.
  htmlLimitedBots: /.*/,
  // Next не має сам створювати чи переписувати CLAUDE.md / AGENTS.md.
  agentRules: false,
  // Кнопку «Дозволити» не можна показати всередині чужої сторінки.
  headers: () =>
    Promise.resolve([
      {
        source: '/oauth/consent',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'Referrer-Policy', value: 'no-referrer' },
        ],
      },
    ]),
  experimental: { agentUpgrade: false },
};

export default config;
