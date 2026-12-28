export type EventStatus = 'draft' | 'published' | 'cancelled' | 'hidden';

/** Публічні дані зустрічі. id міста й категорії збігаються з довідниками в supabase/migrations. */
export interface EventSummary {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  cityId: string;
  place: string;
  /** Момент часу в UTC (ISO 8601); показуємо в Europe/Kyiv. */
  startsAt: string;
  capacity: number;
  /** Включає організатора. */
  participantCount: number;
  organizerName: string;
  accessibilityNote: string | null;
  /** URL обкладинки або null, тоді показуємо заставку категорії. */
  coverPath: string | null;
  status: EventStatus;
}
