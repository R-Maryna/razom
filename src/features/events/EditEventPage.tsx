import { useParams } from 'react-router';
import { PageFrame } from '@/components/ui/PageFrame';
import { ErrorBanner } from '@/components/ui/states';
import { AuthGate } from '@/features/auth/AuthGate';
import { useMember } from '@/features/auth/session';
import { EventForm } from './EventForm';
import { useEvent } from './eventsContext';

export function EditEventPage({ dialog }: { dialog: boolean }) {
  const { id = '' } = useParams();
  const member = useMember();
  const query = useEvent(id);
  const event = query.data;
  const editable =
    event && (event.status === 'draft' || (event.status === 'published' && new Date(event.startsAt) > new Date()));

  return (
    <PageFrame title="Редагувати зустріч" dialog={dialog}>
      {!member ? (
        <AuthGate reason="Увійдіть, щоб редагувати свою зустріч." returnTo={`/events/${id}/edit`} />
      ) : query.isPending ? (
        <p role="status">Завантаження…</p>
      ) : query.isError ? (
        <ErrorBanner onRetry={() => void query.refetch()} />
      ) : !event || !member.organizedIds.includes(event.id) ? (
        <p>Редагувати зустріч може лише її організатор.</p>
      ) : !editable ? (
        <p>Минулу, скасовану чи приховану зустріч редагувати не можна.</p>
      ) : (
        <EventForm key={event.id} event={event} />
      )}
    </PageFrame>
  );
}
