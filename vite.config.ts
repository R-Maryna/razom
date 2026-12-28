import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import { assertNoSecretNames, parseEnv } from './src/lib/env-schema.ts';

export default defineConfig(({ mode }) => {
  // Зупиняємо dev/build до того, як помилкове або секретне значення потрапить у bundle.
  if (!process.env.VITEST) {
    const raw = loadEnv(mode, process.cwd(), 'VITE_');
    assertNoSecretNames(Object.keys(raw));
    parseEnv(raw);
  }

  return {
    plugins: [react()],
    resolve: { tsconfigPaths: true },
    server: { port: 5173, strictPort: true },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['./src/tests/setup.ts'],
    },
  };
});
