import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.generated';
import { env } from './env';

/** null, доки у середовищі немає публічних значень Supabase. */
export const supabase = env.supabase
  ? createClient<Database>(env.supabase.url, env.supabase.publishableKey, { auth: { flowType: 'pkce' } })
  : null;
