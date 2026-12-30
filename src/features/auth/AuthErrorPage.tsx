'use client';

import { PageLink } from '@/lib/navigation';

/** Сюди веде callback, коли вхід не вдався або його скасували. */
export function AuthErrorPage() {
  return (
    <div className="panel">
      <h1>Завершення входу</h1>
      <div role="alert">
        <p>Увійти не вдалося: вхід скасовано або посилання з листа вже використане чи прострочене.</p>
        <PageLink className="text-link" href="/login">
          Спробувати ще раз
        </PageLink>
      </div>
    </div>
  );
}
