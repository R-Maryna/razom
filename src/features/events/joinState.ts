import type { Member } from '@/features/auth/session';
import type { EventSummary } from './types';

export type JoinState = 'open' | 'full' | 'joined' | 'organizer' | 'cancelled' | 'ended' | 'draft' | 'unavailable';

export const joinLabels: Record<JoinState, string> = {
  open: 'Приєднатися',
  full: 'Місць немає',
  joined: '✓ Ви учасник',
  organizer: 'Ви організатор',
  cancelled: 'Скасовано',
  ended: 'Завершено',
  draft: 'Чернетка',
  unavailable: 'Недоступно',
};

export function joinState(event: EventSummary, member: Member | null, now: Date): JoinState {
  if (event.status === 'cancelled') return 'cancelled';
  if (event.status === 'draft') return 'draft';
  if (event.status !== 'published') return 'unavailable';
  if (new Date(event.startsAt) <= now) return 'ended';
  if (member?.organizedIds.includes(event.id)) return 'organizer';
  if (member?.joinedIds.includes(event.id)) return 'joined';
  return event.participantCount >= event.capacity ? 'full' : 'open';
}
