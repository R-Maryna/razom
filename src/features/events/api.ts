import type { EventSummary } from './types';

/** Контракт каталогу. UI залежить лише від нього, а не від fixtures чи Supabase. */
export interface EventsApi {
  /** Майбутні опубліковані зустрічі за часом початку. */
  listUpcoming(): Promise<EventSummary[]>;
  getById(id: string): Promise<EventSummary | null>;
}

/**
 * Fixtures доступні лише в dev/test: у production-збірці Vite вилучає цю гілку разом з імпортом.
 * Реалізацію на Supabase буде додано на етапі роботи з подіями.
 */
async function loadApi(): Promise<EventsApi> {
  if (import.meta.env.DEV) {
    const { fixtureEventsApi } = await import('./fixtures/fixtureEventsApi');
    return fixtureEventsApi;
  }
  throw new Error('EVENTS_API_NOT_CONFIGURED');
}

export const defaultEventsApi: EventsApi = {
  listUpcoming: async () => (await loadApi()).listUpcoming(),
  getById: async (id) => (await loadApi()).getById(id),
};
