import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ConfirmForm } from '@/features/auth/ConfirmForm';
import { RETURN_COOKIE } from '@/features/auth/oauthReturn';
import { RESET_REQUESTED_COOKIE } from '@/features/auth/recovery';
import { hiddenPage } from '@/lib/site';

// Адреса містить одноразовий token: не передаємо її далі в Referer.
export const metadata = { ...hiddenPage('Підтвердження пошти'), referrer: 'no-referrer' as const };

/** Лист веде сюди. Коли форма надсилається сама, а коли потрібна кнопка, — див. ConfirmForm. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { token_hash: token, type } = await searchParams;
  if (typeof token !== 'string' || (type !== 'email' && type !== 'recovery')) redirect('/auth/error');
  const recovery = type === 'recovery';
  // Позначку ставить реєстрація чи запит відновлення в цьому браузері.
  const auto = (await cookies()).has(recovery ? RESET_REQUESTED_COOKIE : RETURN_COOKIE);
  return (
    <div className="panel auth-card">
      <h1>{recovery ? 'Новий пароль' : 'Підтвердження пошти'}</h1>
      {!auto && <p>{recovery ? 'Натисніть кнопку, щоб створити новий пароль.' : 'Натисніть кнопку, щоб завершити реєстрацію.'}</p>}
      <ConfirmForm token={token} type={type} auto={auto} />
    </div>
  );
}
