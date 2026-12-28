import { useQuery } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import { defaultEventsApi, type EventsApi } from './api';

export const EventsApiContext = createContext<EventsApi>(defaultEventsApi);

export function useUpcomingEvents() {
  const api = useContext(EventsApiContext);
  return useQuery({ queryKey: ['events', 'upcoming'], queryFn: () => api.listUpcoming() });
}

export function useEvent(id: string) {
  const api = useContext(EventsApiContext);
  return useQuery({ queryKey: ['events', 'detail', id], queryFn: () => api.getById(id) });
}

/** Кілька зустрічей за id, включно зі скасованими та минулими. */
export function useEventsByIds(ids: string[]) {
  const api = useContext(EventsApiContext);
  return useQuery({
    queryKey: ['events', 'byIds', ids],
    queryFn: async () => (await Promise.all(ids.map((id) => api.getById(id)))).filter((e) => e !== null),
  });
}
