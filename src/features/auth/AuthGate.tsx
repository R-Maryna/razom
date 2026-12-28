import { Link, useLocation } from 'react-router';
import { useAuth } from './session';

export function AuthGate({ reason, returnTo }: { reason: string; returnTo: string }) {
  const location = useLocation();
  const { status, retry } = useAuth();
  const background = (location.state as { background?: unknown } | null)?.background;
  const query = `?returnTo=${encodeURIComponent(returnTo)}`;
  const state = background ? { background } : undefined;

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
          <Link className="btn" to={`/onboarding${query}`} state={state} replace>
            Заповнити профіль
          </Link>
        ) : (
          <>
            <Link className="btn" to={`/register${query}`} state={state} replace>
              Зареєструватися
            </Link>
            <Link className="btn outline" to={`/login${query}`} state={state} replace>
              Увійти
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
