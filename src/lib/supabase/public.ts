import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.generated';
import { env } from '../env';

/** Читає як гість: без cookies і сесії, тому чернетки та особисті дані недоступні (RLS). */
export function createPublicClient() {
  return env.supabase
    ? createClient<Database>(env.supabase.url, env.supabase.publishableKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : null;
}
