import { readOnly, type EventsApi } from '../api';
import { demoEvents } from './events';

export const fixtureEventsApi: EventsApi = {
  ...readOnly,
  listUpcoming: () => Promise.resolve(demoEvents.filter((e) => e.status === 'published')),
  listByIds: (ids) => Promise.resolve(ids.flatMap((id) => demoEvents.filter((e) => e.id === id))),
  getById: (id) => Promise.resolve(demoEvents.find((event) => event.id === id) ?? null),
};
