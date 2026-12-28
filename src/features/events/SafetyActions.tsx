import { useState, type FormEvent } from 'react';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import type { ReportReason } from './api';
import { useAction, useBlocked, useEventsApi } from './eventsContext';
import type { EventSummary } from './types';

const reasons: Array<[ReportReason, string]> = [
  ['spam', 'Спам'],
  ['fraud', 'Шахрайство'],
  ['unsafe', 'Небезпечне місце'],
  ['other', 'Інше'],
];

export function SafetyActions({ event }: { event: EventSummary }) {
  const api = useEventsApi();
  const { run, busy } = useAction();
  const blocked = useBlocked();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const isBlocked = blocked.data?.some((p) => p.id === event.ownerId);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api.report(event.id, reason, details), 'Дякуємо, скаргу отримано')) setReporting(false);
  };

  return (
    <section className="stack" aria-label="Безпека">
      {reporting ? (
        <form className="auth-form" onSubmit={(e) => void send(e)}>
          <label>
            Причина скарги
            <select value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
              {reasons.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Подробиці (необов’язково)
            <input value={details} maxLength={1000} onChange={(e) => setDetails(e.target.value)} />
          </label>
          <button type="submit" className="btn" disabled={busy}>
            Надіслати скаргу
          </button>
          <button type="button" className="btn secondary" onClick={() => setReporting(false)}>
            Не надсилати
          </button>
        </form>
      ) : (
        <button type="button" className="btn secondary" onClick={() => setReporting(true)}>
          Поскаржитися
        </button>
      )}
      {isBlocked ? (
        <p>Ви заблокували цього організатора. Розблокувати можна в профілі.</p>
      ) : (
        <ConfirmButton
          label="Заблокувати організатора"
          question="Його зустрічі зникнуть із вашого каталогу, і записатися на них буде не можна. Інші бачитимуть їх, як і раніше."
          confirmLabel="Так, заблокувати"
          disabled={busy}
          onConfirm={() => void run(() => api.block(event.ownerId), 'Організатора заблоковано')}
        />
      )}
    </section>
  );
}
