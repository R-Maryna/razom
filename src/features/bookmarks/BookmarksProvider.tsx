import { useQuery } from '@tanstack/react-query';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/session';
import { useAction, useEventsApi } from '@/features/events/eventsContext';
import { noSubscribe, readStored, writeStored } from '@/lib/storage';
import { BookmarksContext } from './bookmarks';

const KEY = 'razom.guestBookmarks';

// Рядок, а не масив: знімок useSyncExternalStore має порівнюватися за значенням.
const snapshot = () => JSON.stringify(readStored(KEY));
const parse = (json: string): string[] => {
  const value = JSON.parse(json) as unknown;
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
};

/** Гість зберігає на пристрої, учасник — у БД. Перенесення лише за явною кнопкою. */
export function BookmarksProvider({ children }: { children: ReactNode }) {
  const api = useEventsApi();
  const { status, user } = useAuth();
  const member = status === 'member';
  const stored = useSyncExternalStore(noSubscribe, snapshot, () => 'null');
  const [changed, setLocal] = useState<string[] | null>(null);
  const local = changed ?? parse(stored);
  const toast = useToast();
  const { run } = useAction();
  const remote = useQuery({ queryKey: ['bookmarks', user?.id], queryFn: () => api.listBookmarks(), enabled: member });
  const ids = member ? (remote.data ?? []) : local;

  const storeLocal = (next: string[]) => {
    setLocal(next);
    writeStored(KEY, next);
  };

  const toggle = (id: string) => {
    const removing = ids.includes(id);
    if (member) {
      void run(
        () => (removing ? api.removeBookmark(id) : api.addBookmark(id)),
        removing ? 'Видалено зі збережених' : 'Збережено',
      );
      return;
    }
    storeLocal(removing ? local.filter((x) => x !== id) : [...local, id]);
    toast(removing ? 'Видалено зі збережених' : 'Збережено на цьому пристрої');
  };

  const importLocal = () =>
    void run(async () => {
      // Недоступні вже зустрічі сервер відхилить; решту переносимо.
      const results = await Promise.allSettled(local.map((id) => api.addBookmark(id)));
      storeLocal([]);
      const failed = results.filter((r) => r.status === 'rejected').length;
      toast(failed ? `Перенесено. Недоступних зустрічей: ${failed}` : 'Збережені перенесено в акаунт');
    });

  return (
    <BookmarksContext.Provider value={{ ids, toggle, localCount: member ? local.length : 0, importLocal }}>
      {children}
    </BookmarksContext.Provider>
  );
}
