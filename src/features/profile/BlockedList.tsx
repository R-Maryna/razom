import { useAction, useBlocked, useEventsApi } from '@/features/events/eventsContext';

export function BlockedList() {
  const api = useEventsApi();
  const blocked = useBlocked();
  const { run, busy } = useAction();
  if (!blocked.data?.length) return null;
  return (
    <section aria-labelledby="blocked-title">
      <h2 id="blocked-title">Заблоковані організатори</h2>
      <ul className="blocked">
        {blocked.data.map((person) => (
          <li key={person.id}>
            {person.name}{' '}
            <button type="button" className="btn outline" disabled={busy} onClick={() => void run(() => api.unblock(person.id), 'Розблоковано')}>
              Розблокувати
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
