import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { assertNoSecretNames, parseEnv } from './src/lib/env-schema.ts';

export default defineConfig(({ mode }) => {
  // Зупиняємо dev/build до того, як помилкове або секретне значення потрапить у bundle.
  const raw = process.env.VITEST ? {} : loadEnv(mode, process.cwd(), 'VITE_');
  if (!process.env.VITEST) {
    assertNoSecretNames(Object.keys(raw));
    parseEnv(raw);
  }

  return {
    plugins: [
      react(),
      // Пробна версія не має потрапити в пошуковики.
      raw.VITE_NOINDEX === 'true' && {
        name: 'noindex',
        transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' }, injectTo: 'head' as const }],
      },
    ],
    resolve: { tsconfigPaths: true },
    server: { port: 5173, strictPort: true },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['./src/tests/setup.ts'],
    },
  };
});
