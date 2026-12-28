import type { EventsApi } from '../api';
import { demoEvents } from './events';

export const fixtureEventsApi: EventsApi = {
  listUpcoming: () => Promise.resolve(demoEvents.filter((e) => e.status === 'published')),
  getById: (id) => Promise.resolve(demoEvents.find((event) => event.id === id) ?? null),
};
