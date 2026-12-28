import { Link, useLocation } from 'react-router';
import { useBookmarks } from '@/features/bookmarks/bookmarks';
import { formatStart } from '@/lib/dates';
import { EventCover } from './EventCover';
import { JoinButton } from './JoinButton';
import type { EventSummary } from './types';

export function EventCard({ event, showCity = false }: { event: EventSummary; showCity?: boolean }) {
  const { ids, toggle } = useBookmarks();
  const location = useLocation();
  const saved = ids.includes(event.id);
  const saveLabel = `${saved ? 'Видалити зі збережених' : 'Зберегти'}: ${event.title}`;
  const link = { to: `/events/${event.id}`, state: { background: location }, preventScrollReset: true };

  return (
    <article className="event">
      <div className="event-media">
        {/* Дубль посилання для миші; клавіатура й зчитувач мають назву та «Деталі». */}
        <Link {...link} tabIndex={-1} aria-hidden="true">
          <EventCover src={event.coverPath} categoryId={event.categoryId} className="event-img" />
        </Link>
        <button type="button" className="save" aria-label={saveLabel} aria-pressed={saved} onClick={() => toggle(event.id)}>
          {saved ? '♥' : '♡'}
        </button>
      </div>
      <div className="event-body">
        <p className="event-date">
          {event.status === 'draft' && 'Чернетка · '}
          {formatStart(event.startsAt, new Date())}
        </p>
        <h3 className="event-title">
          <Link {...link}>{event.title}</Link>
        </h3>
        <p className="event-place">
          <span aria-hidden="true">⌖ </span>
          {event.place}
          {showCity && `, ${event.settlement.name}`}
        </p>
        <p className="event-desc">{event.description}</p>
        <p className="event-info">
          <span>
            {event.participantCount} / {event.capacity} учасників
          </span>
          <span className="free">Безкоштовно</span>
        </p>
        <div className="event-actions">
          <JoinButton event={event} />
          <Link {...link} className="details" aria-label={`Деталі: ${event.title}`}>
            Деталі
          </Link>
        </div>
      </div>
    </article>
  );
}
