import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { RETURN_COOKIE } from '@/features/auth/oauthReturn';
import { safeReturnTo } from '@/lib/returnTo';
import { createClient } from '@/lib/supabase/server';

/** Відносна адреса: заголовку Host, який може підмінити клієнт, не довіряємо. */
const redirect = (path: string) =>
  new Response(null, { status: 303, headers: { Location: path, 'Cache-Control': 'private, no-store' } });

/** Обмін одноразового коду (PKCE) на сесію в cookies. Ні код, ні помилку не логуємо. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get('code');
  const returnTo = safeReturnTo(request.cookies.get(RETURN_COOKIE)?.value ?? null);
  const client = code && !params.has('error') ? await createClient() : null;
  if (!client) return redirect('/auth/error');

  const { error } = await client.auth.exchangeCodeForSession(code!);
  if (error) return redirect('/auth/error');
  (await cookies()).delete(RETURN_COOKIE);

  const { data: complete } = await client.rpc('has_current_profile');
  return redirect(complete === true ? returnTo : `/onboarding?returnTo=${encodeURIComponent(returnTo)}`);
}
