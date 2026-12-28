import { Link, useLocation } from 'react-router';
import { useToast } from '@/components/ui/toast';
import { useEntryPath, useMember } from '@/features/auth/session';
import { joinState, joinLabels } from './joinState';
import type { EventSummary } from './types';

/**
 * Гість іде на реєстрацію й повертається до деталей зустрічі; участь він підтвердить там окремо.
 * На картці учасник теж спершу відкриває деталі.
 */
export function JoinButton({ event, inDetails = false }: { event: EventSummary; inDetails?: boolean }) {
  const member = useMember();
  const entry = useEntryPath();
  const location = useLocation();
  const toast = useToast();
  const state = joinState(event, member, new Date());
  const background = (location.state as { background?: unknown } | null)?.background ?? location;

  if (state !== 'open') {
    return (
      <button type="button" className={`btn ${state === 'joined' || state === 'organizer' ? 'joined' : ''}`} disabled>
        {joinLabels[state]}
      </button>
    );
  }
  if (!member) {
    return (
      <Link
        className="btn"
        to={entry(`/events/${event.id}`)}
        state={{ background }}
        replace={inDetails}
        preventScrollReset
      >
        {joinLabels.open}
      </Link>
    );
  }
  if (!inDetails) {
    return (
      <Link className="btn" to={`/events/${event.id}`} state={{ background }} preventScrollReset>
        {joinLabels.open}
      </Link>
    );
  }
  return (
    <button type="button" className="btn" onClick={() => toast('Запис на зустрічі ще не підключено')}>
      Підтвердити участь
    </button>
  );
}
