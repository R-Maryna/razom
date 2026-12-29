'use client';

import Link from 'next/link';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/ui/states';
import { useBookmarks } from '@/features/bookmarks/bookmarks';
import { useMember } from '@/features/auth/session';
import { EventCard } from './EventCard';
import { useEventsByIds } from './eventsContext';

export function SavedPage() {
  const { ids, localCount, importLocal } = useBookmarks();
  const member = useMember();
  const events = useEventsByIds(ids);

  return (
    <>
      <title>Збережені зустрічі — Разом</title>
      <h1>Збережені зустрічі</h1>
      {!member && <p className="muted">Без входу збережені зустрічі лишаються тільки на цьому пристрої.</p>}
      {localCount > 0 && (
        <p className="notice">
          На цьому пристрої є збережені зустрічі ({localCount}).{' '}
          <button type="button" className="btn" onClick={importLocal}>
            Додати в мій акаунт
          </button>
        </p>
      )}
      {events.isPending ? (
        <LoadingCards />
      ) : events.isError ? (
        <ErrorBanner onRetry={() => void events.refetch()} />
      ) : events.data.length === 0 ? (
        <EmptyState title="Ще немає збережених зустрічей" text="Перегляньте зустрічі та оберіть цікаву.">
          <Link className="btn" href="/">
            Переглянути зустрічі
          </Link>
        </EmptyState>
      ) : (
        <div className="cards">
          <h2 className="visually-hidden">Список зустрічей</h2>
          {events.data.map((event) => (
            <EventCard key={event.id} event={event} showCity />
          ))}
        </div>
      )}
    </>
  );
}
