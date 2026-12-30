import { useRouter } from 'next/navigation';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { PageLink } from '@/lib/navigation';
import { plural } from '@/lib/plural';
import { useAction, useEventsApi, useParticipants } from './eventsContext';
import type { EventSummary } from './types';

/** Дії організатора. Право власника сервер перевіряє в кожній RPC. */
export function ManageEvent({ event }: { event: EventSummary }) {
  const api = useEventsApi();
  const { run, busy } = useAction();
  const router = useRouter();
  const participants = useParticipants(event.id, true);
  const editable = event.status === 'draft' || (event.status === 'published' && new Date(event.startsAt) > new Date());
  const count = participants.data?.length ?? 0;

  return (
    <section className="manage" aria-label="Керування зустріччю">
      {participants.data && (
        <>
          <p>
            {count === 0 ? 'Крім вас, поки ніхто не записався.' : `Записалися ${count} ${plural(count, ['людина', 'людини', 'людей'])}:`}
          </p>
          {count > 0 && (
            <ul>
              {participants.data.map((p) => (
                <li key={p.id}>{p.name}</li>
              ))}
            </ul>
          )}
        </>
      )}
      {editable && (
        <div className="stack">
          <PageLink className="btn outline" href={`/events/${event.id}/edit`} replace>
            {event.status === 'draft' ? 'Дописати й опублікувати' : 'Редагувати'}
          </PageLink>
          {event.status === 'published' ? (
            <ConfirmButton
              label="Скасувати зустріч"
              question="Зустріч зникне з каталогу. Повернути її не можна. Попередьте учасників: сайт поки не надсилає повідомлень."
              confirmLabel="Так, скасувати зустріч"
              disabled={busy}
              onConfirm={() => void run(() => api.cancel(event.id), 'Зустріч скасовано')}
            />
          ) : (
            <ConfirmButton
              label="Видалити чернетку"
              question="Чернетку та її фото буде видалено."
              confirmLabel="Так, видалити"
              disabled={busy}
              onConfirm={() =>
                void (async () => {
                  if (await run(() => api.discardDraft(event.id), 'Чернетку видалено')) router.replace('/my-events');
                })()
              }
            />
          )}
        </div>
      )}
    </section>
  );
}
