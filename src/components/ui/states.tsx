import type { ReactNode } from 'react';

export function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  );
}

export function ErrorBanner({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="empty" role="alert">
      <h2>Не вдалося завантажити зустрічі</h2>
      <p>Перевірте з’єднання з інтернетом і спробуйте ще раз.</p>
      <button type="button" className="btn" onClick={onRetry}>
        Спробувати ще раз
      </button>
    </div>
  );
}

export function LoadingCards() {
  return (
    <div className="cards" aria-busy="true">
      <p className="visually-hidden">Завантаження зустрічей…</p>
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="event skeleton" aria-hidden="true" />
      ))}
    </div>
  );
}
