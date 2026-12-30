// Записує ПУБЛІЧНІ значення локального Supabase у .env.development.local (у Git не потрапляє).
// Цей файл має вищий пріоритет за .env.local, тож `npm run dev` працює з локальною базою.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const output = execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const value = (name) => output.match(new RegExp(`^${name}="?(.*?)"?$`, 'm'))?.[1];
const url = value('API_URL');
const key = value('PUBLISHABLE_KEY');
if (!url || !key || !['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
  throw new Error('Локальний Supabase не запущений: npm run db:start');
}
writeFileSync(
  '.env.development.local',
  `# Створено npm run db:env. Лише локальна база.\nNEXT_PUBLIC_SUPABASE_URL=${url}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${key}\nNEXT_PUBLIC_APP_URL=http://localhost:3000\n`,
);
console.log('Готово: .env.development.local вказує на локальний Supabase.');
