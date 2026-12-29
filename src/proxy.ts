import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';

/** Не єдиний захист: права на дані перевіряють RLS і RPC. */
export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)'],
};
