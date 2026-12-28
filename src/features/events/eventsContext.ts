import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/session';
import { defaultEventsApi, type EventsApi } from './api';
import { eventMessage } from './errors';

export const EventsApiContext = createContext<EventsApi>(defaultEventsApi);
export const useEventsApi = () => useContext(EventsApiContext);

/** id у ключах, щоб приватні дані однієї людини не показалися іншій із кешу. */
const useViewer = () => useAuth().user?.id ?? 'guest';

export function useUpcomingEvents() {
  const api = useEventsApi();
  return useQuery({ queryKey: ['events', 'upcoming'], queryFn: () => api.listUpcoming() });
}

export function useEvent(id: string) {
  const api = useEventsApi();
  const viewer = useViewer();
  return useQuery({ queryKey: ['events', 'detail', id, viewer], queryFn: () => api.getById(id) });
}

export function useEventsByIds(ids: string[]) {
  const api = useEventsApi();
  const viewer = useViewer();
  return useQuery({ queryKey: ['events', 'byIds', ids, viewer], queryFn: () => api.listByIds(ids) });
}

export function useParticipants(id: string, enabled: boolean) {
  const api = useEventsApi();
  const viewer = useViewer();
  return useQuery({ queryKey: ['events', 'participants', id, viewer], queryFn: () => api.participants(id), enabled });
}

export function useBlocked() {
  const api = useEventsApi();
  const { status, user } = useAuth();
  return useQuery({ queryKey: ['blocked', user?.id], queryFn: () => api.listBlocked(), enabled: status === 'member' });
}

/** Після будь-якої зміни (вдалої чи ні) перечитуємо стан із сервера; без оптимістичних лічильників. */
export function useRefresh() {
  const client = useQueryClient();
  return useCallback(
    () => Promise.all(['events', 'account', 'blocked', 'bookmarks'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
    [client],
  );
}

export function useAction() {
  const refresh = useRefresh();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (action: () => Promise<unknown>, success?: string) => {
      setBusy(true);
      try {
        await action();
        await refresh();
        if (success) toast(success);
        return true;
      } catch (error) {
        toast(eventMessage(error));
        await refresh();
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh, toast],
  );
  return { run, busy };
}
