import { defineConfig } from 'vitest/config';

/** Інтеграційні тести проти ЛОКАЛЬНОГО Supabase (`npm run db:start`). */
export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['supabase/tests/integration/setup.ts'],
    include: ['supabase/tests/integration/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Одна спільна база: файли по черзі, щоб гонки відтворювались керовано.
    fileParallelism: false,
  },
});
