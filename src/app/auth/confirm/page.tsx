import { redirect } from 'next/navigation';
import { hiddenPage } from '@/lib/site';

// Адреса містить одноразовий token: не передаємо її далі в Referer.
export const metadata = { ...hiddenPage('Підтвердження пошти'), referrer: 'no-referrer' as const };

/**
 * Лист веде сюди. Token витрачається лише кнопкою (POST): поштові сканери,
 * які відкривають посилання наперед, його не зіпсують.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { token_hash: token, type } = await searchParams;
  if (typeof token !== 'string' || (type !== 'email' && type !== 'recovery')) redirect('/auth/error');
  const recovery = type === 'recovery';
  return (
    <div className="panel auth-card">
      <h1>{recovery ? 'Новий пароль' : 'Підтвердження пошти'}</h1>
      <p>{recovery ? 'Натисніть кнопку, щоб створити новий пароль.' : 'Натисніть кнопку, щоб завершити реєстрацію.'}</p>
      <form className="auth-form" method="post" action="/auth/confirm/verify">
        <input type="hidden" name="token_hash" value={token} />
        <input type="hidden" name="type" value={type} />
        <button type="submit" className="btn">
          {recovery ? 'Продовжити' : 'Підтвердити'}
        </button>
      </form>
    </div>
  );
}
