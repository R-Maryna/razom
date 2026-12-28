import type { EventsApi } from '../api';
import { demoEvents } from './events';

export const fixtureEventsApi: EventsApi = {
  listUpcoming: () => Promise.resolve(demoEvents),
  getById: (id) => Promise.resolve(demoEvents.find((event) => event.id === id) ?? null),
};
