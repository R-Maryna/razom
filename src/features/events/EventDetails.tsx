'use client';

import Link from 'next/link';
import { PageFrame } from '@/components/ui/PageFrame';
import { ErrorBanner } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useMember } from '@/features/auth/session';
import { useBookmarks } from '@/features/bookmarks/bookmarks';
import { formatStart } from '@/lib/dates';
import { findCategory } from './catalog';
import { EventCover } from './EventCover';
import { useEvent } from './eventsContext';
import { JoinButton } from './JoinButton';
import { ManageEvent } from './ManageEvent';
import { SafetyActions } from './SafetyActions';

export function EventDetails({ id, dialog }: { id: string; dialog: boolean }) {
  const query = useEvent(id);
  const { ids, toggle } = useBookmarks();
  const toast = useToast();
  const event = query.data;
  const member = useMember();

  if (!event) {
    return (
      <PageFrame title={query.isPending ? 'Завантаження…' : query.isError ? 'Помилка' : 'Зустріч не знайдено'} dialog={dialog}>
        {query.isError && <ErrorBanner onRetry={() => void query.refetch()} />}
        {query.isSuccess && (
          <>
            <p>Можливо, посилання застаріло або зустріч більше недоступна.</p>
            <p>
              <Link className="text-link" href="/">
                Перейти до зустрічей
              </Link>
            </p>
          </>
        )}
      </PageFrame>
    );
  }

  const share = async () => {
    const url = `${window.location.origin}/events/${event.id}`;
    try {
      if (navigator.share) await navigator.share({ title: event.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Посилання скопійовано');
      }
    } catch (error) {
      // AbortError — людина сама закрила вікно поширення.
      if ((error as Error).name !== 'AbortError') toast(`Скопіюйте посилання: ${url}`);
    }
  };
  const saved = ids.includes(event.id);
  const isOwner = Boolean(member?.organizedIds.includes(event.id));
  const isPublic = event.status === 'published' || event.status === 'cancelled';

  return (
    <PageFrame title={event.title} dialog={dialog}>
      <EventCover src={event.coverPath} categoryId={event.categoryId} className="detail-img" />
      {event.status === 'cancelled' && <p className="notice">Організатор скасував цю зустріч.</p>}
      {event.status === 'draft' && <p className="notice">Чернетка: її бачите лише ви.</p>}
      {event.status === 'hidden' && <p className="notice">Зустріч приховано модератором.</p>}
      <p>
        <strong suppressHydrationWarning>{formatStart(event.startsAt, new Date(), 'long')}</strong>
      </p>
      <p>
        <span aria-hidden="true">⌖ </span>
        {event.place}, {event.settlement.name}
      </p>
      <p>{event.description}</p>
      {event.accessibilityNote && <p>Доступність: {event.accessibilityNote}</p>}
      <p>
        Категорія: {findCategory(event.categoryId)?.name}
        <br />
        Організатор: {event.organizerName}
        <br />
        Учасники: {event.participantCount} з {event.capacity} · <span className="free">Безкоштовно</span>
      </p>
      <p>
        <Link className="text-link" href="/safety">
          Як безпечно зустрічатися
        </Link>
      </p>
      <div className="stack">
        <JoinButton event={event} inDetails />
        <button type="button" className="btn outline" aria-pressed={saved} onClick={() => toggle(event.id)}>
          {saved ? '♥ Збережено' : '♡ Зберегти'}
        </button>
        {isPublic && (
          <button type="button" className="btn secondary" onClick={() => void share()}>
            Поділитися
          </button>
        )}
      </div>
      {isOwner && <ManageEvent event={event} />}
      {member && !isOwner && isPublic && <SafetyActions event={event} />}
      {process.env.NODE_ENV !== 'production' && <p className="demo-note">Демонстраційна подія.</p>}
    </PageFrame>
  );
}
