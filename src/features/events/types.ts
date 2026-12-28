import type { Settlement } from '@/features/settlements/types';

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'hidden';

/** Публічні дані зустрічі. id категорії збігаються з довідниками в supabase/migrations. */
export interface EventSummary {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  settlement: Settlement;
  place: string;
  /** Момент часу в UTC (ISO 8601); показуємо в Europe/Kyiv. */
  startsAt: string;
  capacity: number;
  /** Включає організатора. */
  participantCount: number;
  organizerName: string;
  ownerId: string;
  /** Шлях у Storage; потрібен власнику для заміни фото. */
  coverFile: string | null;
  accessibilityNote: string | null;
  /** URL обкладинки або null, тоді показуємо заставку категорії. */
  coverPath: string | null;
  status: EventStatus;
}
