import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { RETURN_COOKIE } from '@/features/auth/oauthReturn';
import { RECOVERY_COOKIE } from '@/features/auth/recovery';
import { passwordFits } from '@/features/auth/schemas';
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
  const password = form.get('password');
  // Перевіряємо до verifyOtp: невдалий пароль не повинен витратити посилання.
  if (type === 'email' && typeof token === 'string' && !(typeof password === 'string' && passwordFits(password))) {
    return redirect(`/auth/confirm?${new URLSearchParams({ token_hash: token, type, error: 'password' }).toString()}`);
  }
  const client = typeof token === 'string' && (type === 'email' || type === 'recovery') ? await createClient() : null;
  if (!client) return redirect('/auth/error');

  const { data, error } = await client.auth.verifyOtp({ token_hash: token as string, type: type as 'email' | 'recovery' });
  if (error || !data.user) return redirect('/auth/error');
  const user = data.user;
  const store = await cookies();
  /*
   * Захист від чужої реєстрації на вашу пошту: Supabase лишає пароль першої реєстрації,
   * тому після підтвердження пароль задає власник скриньки.
   */
  const setPassword = async (value: string) => {
    const result = await client.auth.updateUser({ password: value });
    if (result.error && result.error.code !== 'same_password') return false;
    await client.auth.signOut({ scope: 'others' });
    return true;
  };
  const toNewPassword = () => {
    store.set(RECOVERY_COOKIE, user.id, { path: '/', maxAge: 600, sameSite: 'lax', secure: env.appUrl?.startsWith('https:') });
    return redirect('/reset-password');
  };

  if (type === 'recovery') {
    // Пошту підтверджено щойно цим посиланням: пароль міг задати чужий, тож замінюємо випадковим одразу.
    const confirmedNow = Date.now() - Date.parse(user.email_confirmed_at ?? '') < 60_000;
    if (confirmedNow && !(await setPassword(crypto.randomUUID()))) {
      await client.auth.signOut({ scope: 'local' });
      return redirect('/auth/error');
    }
    return toNewPassword();
  }
  if (!(await setPassword(password as string))) return toNewPassword();

  const returnTo = safeReturnTo(request.cookies.get(RETURN_COOKIE)?.value ?? null);
  store.delete(RETURN_COOKIE);
  const { data: complete } = await client.rpc('has_current_profile');
  return redirect(complete === true ? returnTo : `/onboarding?returnTo=${encodeURIComponent(returnTo)}`);
}
