import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { RETURN_COOKIE } from '@/features/auth/oauthReturn';
import { PASSWORD_PENDING_COOKIE, RECOVERY_COOKIE, RESET_REQUESTED_COOKIE } from '@/features/auth/recovery';
import { env } from '@/lib/env';
import { safeReturnTo } from '@/lib/returnTo';
import { createClient } from '@/lib/supabase/server';

/** Відносна адреса: заголовку Host не довіряємо. */
const redirect = (path: string) =>
  new Response(null, { status: 303, headers: { Location: path, 'Cache-Control': 'private, no-store' } });

/** Лише форма з нашого сайту: інакше чужа сторінка могла б увійти людиною у свій акаунт. */
function sameOrigin(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = request.headers.get('origin');
  return Boolean(origin && env.appUrl && origin === new URL(env.appUrl).origin);
}

/** Ні token, ні помилку не логуємо. */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return redirect('/auth/error');
  const form = await request.formData();
  const token = form.get('token_hash');
  const type = form.get('type');
  const client = typeof token === 'string' && (type === 'email' || type === 'recovery') ? await createClient() : null;
  if (!client) return redirect('/auth/error');

  const { data, error } = await client.auth.verifyOtp({ token_hash: token as string, type: type as 'email' | 'recovery' });
  if (error || !data.user) return redirect('/auth/error');
  const user = data.user;
  const store = await cookies();
  const secure = env.appUrl?.startsWith('https:');
  /*
   * Захист від чужої реєстрації на вашу пошту: Supabase лишає пароль першої реєстрації.
   * Щойно підтверджену пошту отримує її власник, тож пароль одразу замінюємо випадковим.
   */
  const confirmedNow = Date.now() - Date.parse(user.email_confirmed_at ?? '') < 60_000;
  if (confirmedNow) {
    const replaced = await client.auth.updateUser({ password: `Aa1-${crypto.randomUUID()}` });
    if (replaced.error) {
      await client.auth.signOut({ scope: 'local' });
      return redirect('/auth/error');
    }
    await client.auth.signOut({ scope: 'others' });
  }

  if (type === 'recovery') {
    store.delete(RESET_REQUESTED_COOKIE);
    store.set(RECOVERY_COOKIE, user.id, { path: '/', maxAge: 600, sameSite: 'lax', secure });
    return redirect('/reset-password');
  }
  // Читає анкета в браузері, тому не HttpOnly.
  if (confirmedNow) store.set(PASSWORD_PENDING_COOKIE, user.id, { path: '/', maxAge: 30 * 24 * 3600, sameSite: 'lax', secure });

  const returnTo = safeReturnTo(request.cookies.get(RETURN_COOKIE)?.value ?? null);
  store.delete(RETURN_COOKIE);
  const { data: complete } = await client.rpc('has_current_profile');
  return redirect(complete === true ? returnTo : `/onboarding?returnTo=${encodeURIComponent(returnTo)}`);
}
