import { Link, useParams } from 'react-router';
import { PageFrame } from '@/components/ui/PageFrame';
import { ErrorBanner } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { useBookmarks } from '@/features/bookmarks/bookmarks';
import { formatStart } from '@/lib/dates';
import { cityName, findCategory } from './catalog';
import { EventCover } from './EventCover';
import { useEvent } from './eventsContext';
import { JoinButton } from './JoinButton';

export function EventDetails({ dialog }: { dialog: boolean }) {
  const { id = '' } = useParams();
  const query = useEvent(id);
  const { ids, toggle } = useBookmarks();
  const toast = useToast();
  const event = query.data;

  if (!event) {
    return (
      <PageFrame title={query.isPending ? 'Завантаження…' : query.isError ? 'Помилка' : 'Зустріч не знайдено'} dialog={dialog}>
        {query.isError && <ErrorBanner onRetry={() => void query.refetch()} />}
        {query.isSuccess && (
          <>
            <p>Можливо, посилання застаріло або зустріч більше недоступна.</p>
            <p>
              <Link className="text-link" to="/">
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

  return (
    <PageFrame title={event.title} dialog={dialog}>
      <EventCover src={event.coverPath} categoryId={event.categoryId} className="detail-img" />
      {event.status === 'cancelled' && (
        <p className="notice">Організатор скасував цю зустріч.</p>
      )}
      <p>
        <strong>{formatStart(event.startsAt, new Date(), 'long')}</strong>
      </p>
      <p>
        <span aria-hidden="true">⌖ </span>
        {event.place}, {cityName(event.cityId)}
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
        <Link className="text-link" to="/safety">
          Як безпечно зустрічатися
        </Link>
      </p>
      <div className="stack">
        <JoinButton event={event} inDetails />
        <button type="button" className="btn outline" aria-pressed={saved} onClick={() => toggle(event.id)}>
          {saved ? '♥ Збережено' : '♡ Зберегти'}
        </button>
        <button type="button" className="btn secondary" onClick={() => void share()}>
          Поділитися
        </button>
      </div>
      {import.meta.env.DEV && <p className="demo-note">Демонстраційна подія.</p>}
    </PageFrame>
  );
}
