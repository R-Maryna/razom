import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from '@/types/database.generated';
import { env } from '../env';
import { cookieOptions } from './options';

/**
 * Окремий клієнт на кожен запит. Лише там, де cookies можна записати (route handler, server action):
 * у Server Component запис кине помилку, і її не слід ковтати.
 */
export async function createClient() {
  if (!env.supabase) return null;
  const store = await cookies();
  return createServerClient<Database>(env.supabase.url, env.supabase.publishableKey, {
    cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) => store.set(name, value, options)),
    },
  });
}
