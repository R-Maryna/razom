import Link from 'next/link';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { useEntryPath, useMember } from '@/features/auth/session';
import { usePage } from '@/lib/navigation';
import { useAction, useEventsApi } from './eventsContext';
import { joinLabels, joinState } from './joinState';
import type { EventSummary } from './types';

/**
 * Гість іде на реєстрацію й повертається до деталей зустрічі; участь він підтверджує там окремо.
 * На картці учасник теж спершу відкриває деталі.
 */
export function JoinButton({ event, inDetails = false }: { event: EventSummary; inDetails?: boolean }) {
  const member = useMember();
  const entry = useEntryPath();
  const { modalOpen } = usePage();
  const api = useEventsApi();
  const { run, busy } = useAction();
  const state = joinState(event, member, new Date());

  if (state !== 'open') {
    return (
      <>
        <button type="button" className={`btn ${state === 'joined' || state === 'organizer' ? 'joined' : ''}`} disabled>
          {joinLabels[state]}
        </button>
        {inDetails && state === 'joined' && (
          <ConfirmButton
            label="Скасувати участь"
            question="Звільнити ваше місце на цій зустрічі?"
            confirmLabel="Так, скасувати участь"
            disabled={busy}
            onConfirm={() => void run(() => api.leave(event.id), 'Участь скасовано')}
          />
        )}
      </>
    );
  }
  if (!member) {
    return (
      <Link className="btn" href={entry(`/events/${event.id}`)} replace={inDetails && modalOpen} scroll={false}
        // З окремої сторінки зустрічі заздалегідь завантажений маршрут змушує Next перезавантажити сторінку замість вікна.
        prefetch={false}>
        {joinLabels.open}
      </Link>
    );
  }
  if (!inDetails) {
    return (
      <Link className="btn" href={`/events/${event.id}`} scroll={false}>
        {joinLabels.open}
      </Link>
    );
  }
  return (
    <button type="button" className="btn" disabled={busy} onClick={() => void run(() => api.join(event.id), 'Ви приєдналися')}>
      {busy ? 'Записуємо…' : 'Підтвердити участь'}
    </button>
  );
}
