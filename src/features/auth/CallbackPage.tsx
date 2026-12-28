import { Link, Navigate, useSearchParams } from 'react-router';
import { readReturnTo } from './oauthReturn';
import { useAuth } from './session';

/** Supabase сам обмінює code на сесію; тут лише чекаємо й ведемо далі. */
export function CallbackPage() {
  const { status, retry } = useAuth();
  const [params] = useSearchParams();
  const returnTo = readReturnTo();

  if (status === 'member') return <Navigate to={returnTo} replace />;
  if (status === 'incomplete') return <Navigate to={`/onboarding?returnTo=${encodeURIComponent(returnTo)}`} replace />;

  const failed = params.has('error') || status === 'guest';
  return (
    <div className="panel">
      <title>Завершення входу — Разом</title>
      <h1>Завершення входу</h1>
      {status === 'error' ? (
        <div role="alert">
          <p>Не вдалося завантажити профіль.</p>
          <button type="button" className="btn" onClick={retry}>
            Спробувати ще раз
          </button>
        </div>
      ) : failed ? (
        <div role="alert">
          <p>Увійти не вдалося або вхід скасовано.</p>
          <Link className="text-link" to="/login">
            Спробувати ще раз
          </Link>
        </div>
      ) : (
        <p role="status">Зачекайте, перевіряємо вхід…</p>
      )}
    </div>
  );
}
