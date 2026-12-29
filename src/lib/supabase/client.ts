import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '@/types/database.generated';
import { env } from '../env';
import { cookieOptions } from './options';

/** Сесію, що лишилася в localStorage з часів без SSR, не переносимо: прибираємо й просимо увійти знову. */
function dropLegacySession(url: string) {
  try {
    window.localStorage.removeItem(`sb-${new URL(url).hostname.split('.')[0]}-auth-token`);
  } catch {
    // На сервері чи без доступу до сховища прибирати нічого.
  }
}

if (env.supabase && typeof window !== 'undefined') dropLegacySession(env.supabase.url);

/** Клієнт браузера; сесія в cookies. null, доки у середовищі немає публічних значень Supabase. */
export const supabase = env.supabase
  ? createBrowserClient<Database>(env.supabase.url, env.supabase.publishableKey, { cookieOptions })
  : null;
