import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import type { Database } from '@/types/database.generated';
import { env } from '../env';
import { cookieOptions } from './options';

/** Оновлює прострочену сесію до рендеру й передає нові cookies і сторінці, і браузеру. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  let cacheHeaders: Record<string, string> = {};

  if (env.supabase) {
    const client = createServerClient<Database>(env.supabase.url, env.supabase.publishableKey, {
      cookieOptions,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          cacheHeaders = headers;
        },
      },
    });
    // Між створенням клієнта й цим викликом нічого не додавати: саме він оновлює сесію.
    await client.auth.getClaims();
  }

  Object.entries(cacheHeaders).forEach(([name, value]) => response.headers.set(name, value));
  // Відповідь може залежати від сесії: спільні кеші не повинні її зберігати.
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
