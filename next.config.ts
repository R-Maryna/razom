import type { NextConfig } from 'next';
import { assertNoSecretNames, parseEnv } from './src/lib/env-schema';

// Зупиняємо dev/build до того, як помилкове або секретне значення потрапить у bundle.
assertNoSecretNames(Object.keys(process.env).filter((name) => name.startsWith('NEXT_PUBLIC_')));
parseEnv(process.env);

const config: NextConfig = {
  // Окрема тека для тестового сервера, щоб він не конфліктував із `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  devIndicators: false,
  // Next не має сам створювати чи переписувати CLAUDE.md / AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
