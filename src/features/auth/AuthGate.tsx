import { PageLink } from '@/lib/navigation';
import { useAuth } from './session';

export function AuthGate({ reason, returnTo }: { reason: string; returnTo: string }) {
  const { status, retry } = useAuth();
  const query = `?returnTo=${encodeURIComponent(returnTo)}`;

  if (status === 'loading') return <p role="status">Перевіряємо вхід…</p>;
  if (status === 'error') {
    return (
      <div role="alert">
        <p>Не вдалося завантажити профіль.</p>
        <button type="button" className="btn" onClick={retry}>
          Спробувати ще раз
        </button>
      </div>
    );
  }
  return (
    <div className="auth-gate">
      <p>{status === 'incomplete' ? 'Залишилося заповнити профіль.' : reason}</p>
      <div className="stack">
        {status === 'incomplete' ? (
          <PageLink className="btn" href={`/onboarding${query}`} replace>
            Заповнити профіль
          </PageLink>
        ) : (
          <>
            <PageLink className="btn" href={`/register${query}`} replace>
              Зареєструватися
            </PageLink>
            <PageLink className="btn outline" href={`/login${query}`} replace>
              Увійти
            </PageLink>
          </>
        )}
      </div>
    </div>
  );
}
