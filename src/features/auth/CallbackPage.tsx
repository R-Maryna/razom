'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useGo } from '@/lib/navigation';
import { Redirect } from './navigation';
import { readReturnTo } from './oauthReturn';
import { useAuth } from './session';

/** Supabase сам обмінює code на сесію; тут лише чекаємо й ведемо далі. */
export function CallbackPage() {
  const { status, retry } = useAuth();
  const params = useSearchParams();
  const go = useGo();

  // sessionStorage читаємо лише в браузері, у момент переходу.
  if (status === 'member') return <Redirect go={() => go(readReturnTo(), { replace: true })} />;
  if (status === 'incomplete') {
    return <Redirect go={() => go(`/onboarding?returnTo=${encodeURIComponent(readReturnTo())}`, { replace: true })} />;
  }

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
          <Link className="text-link" href="/login">
            Спробувати ще раз
          </Link>
        </div>
      ) : (
        <p role="status">Зачекайте, перевіряємо вхід…</p>
      )}
    </div>
  );
}
