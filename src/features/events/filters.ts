import { matchesWhen, whenOptions, type When } from '@/lib/dates';
import { isSettlementId, PILOT } from '@/features/settlements/types';
import { findCategory } from './catalog';
import type { EventSummary } from './types';

export interface Filters {
  q: string;
  /** Код населеного пункту. */
  place: string;
  category: string;
  when: When;
}

export const defaultFilters: Filters = { q: '', place: PILOT.id, category: '', when: 'all' };

/** Невідомі значення з адресного рядка замінюються типовими. */
export function readFilters(params: URLSearchParams): Filters {
  const place = params.get('place') ?? '';
  const category = params.get('cat') ?? '';
  return {
    q: (params.get('q') ?? '').trim().slice(0, 100),
    place: isSettlementId(place) ? place : PILOT.id,
    category: findCategory(category) ? category : '',
    when: whenOptions.find((o) => o.id === params.get('when'))?.id ?? 'all',
  };
}

export function writeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.place !== PILOT.id) params.set('place', filters.place);
  if (filters.category) params.set('cat', filters.category);
  if (filters.when !== 'all') params.set('when', filters.when);
  return params;
}

const normalize = (text: string) => text.toLocaleLowerCase('uk').replace(/[’ʼ]/g, "'");

export function filterEvents(events: EventSummary[], filters: Filters, now: Date): EventSummary[] {
  const query = normalize(filters.q);
  return events
    .filter(
      (e) =>
        e.status === 'published' &&
        new Date(e.startsAt) > now &&
        e.settlement.id === filters.place &&
        (!filters.category || e.categoryId === filters.category) &&
        (!query || normalize(`${e.title} ${e.description} ${e.place}`).includes(query)) &&
        matchesWhen(e.startsAt, filters.when, now),
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id));
}
