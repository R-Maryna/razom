import { supabase } from '@/lib/supabase/client';
import { EventsFailure } from './errors';
import { createSupabaseEventsApi } from './supabaseEventsApi';
import type { EventSummary } from './types';

export interface EventInput {
  title: string;
  categoryId: string;
  settlementId: string;
  description: string;
  place: string;
  startsAt: string;
  capacity: number;
  accessibilityNote: string;
}

export type ReportReason = 'spam' | 'fraud' | 'unsafe' | 'other';

export interface Person {
  id: string;
  name: string;
}

/** Контракт подій. UI залежить лише від нього; права та обмеження перевіряє сервер. */
export interface EventsApi {
  /** Майбутні опубліковані зустрічі за часом початку. */
  listUpcoming: () => Promise<EventSummary[]>;
  listByIds: (ids: string[]) => Promise<EventSummary[]>;
  getById: (id: string) => Promise<EventSummary | null>;

  join: (id: string) => Promise<void>;
  leave: (id: string) => Promise<void>;
  createDraft: (input: EventInput) => Promise<string>;
  update: (id: string, input: EventInput) => Promise<void>;
  /** Замінює або (null) прибирає фото. */
  setCover: (id: string, photo: Blob | null, previousFile: string | null) => Promise<void>;
  publish: (id: string) => Promise<void>;
  cancel: (id: string) => Promise<void>;
  discardDraft: (id: string) => Promise<void>;
  participants: (id: string) => Promise<Person[]>;

  listBookmarks: () => Promise<string[]>;
  addBookmark: (id: string) => Promise<void>;
  removeBookmark: (id: string) => Promise<void>;

  report: (id: string, reason: ReportReason, details: string) => Promise<void>;
  listBlocked: () => Promise<Person[]>;
  block: (userId: string) => Promise<void>;
  unblock: (userId: string) => Promise<void>;
}

const unavailable = () => Promise.reject(new EventsFailure('UNAVAILABLE'));

/** Без бази все, крім читання, чесно відмовляє. */
export const readOnly = {
  join: unavailable,
  leave: unavailable,
  createDraft: unavailable,
  update: unavailable,
  setCover: unavailable,
  publish: unavailable,
  cancel: unavailable,
  discardDraft: unavailable,
  participants: unavailable,
  listBookmarks: unavailable,
  addBookmark: unavailable,
  removeBookmark: unavailable,
  report: unavailable,
  listBlocked: unavailable,
  block: unavailable,
  unblock: unavailable,
} satisfies Partial<EventsApi>;

/**
 * Без налаштованого Supabase у dev/test показуємо fixtures; у production-збірці вилучає
 * цю гілку разом з імпортом.
 */
async function loadFixtures(): Promise<EventsApi> {
  if (process.env.NODE_ENV !== 'production') {
    const { fixtureEventsApi } = await import('./fixtures/fixtureEventsApi');
    return fixtureEventsApi;
  }
  throw new Error('EVENTS_API_NOT_CONFIGURED');
}

export const defaultEventsApi: EventsApi = supabase
  ? createSupabaseEventsApi(supabase)
  : {
      ...readOnly,
      listUpcoming: async () => (await loadFixtures()).listUpcoming(),
      listByIds: async (ids) => (await loadFixtures()).listByIds(ids),
      getById: async (id) => (await loadFixtures()).getById(id),
    };
