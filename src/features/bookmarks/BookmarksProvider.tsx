import { useState, type ReactNode } from 'react';
import { useToast } from '@/components/ui/toast';
import { readStored, writeStored } from '@/lib/storage';
import { BookmarksContext } from './bookmarks';

const KEY = 'razom.guestBookmarks';

const load = (): string[] => {
  const value = readStored(KEY);
  return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
};

/** Гостьові збережені живуть на пристрої; перенесення в акаунт — після підключення входу. */
export function BookmarksProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState(load);
  const toast = useToast();

  const toggle = (id: string) => {
    const removing = ids.includes(id);
    const next = removing ? ids.filter((x) => x !== id) : [...ids, id];
    setIds(next);
    writeStored(KEY, next);
    toast(removing ? 'Видалено зі збережених' : 'Збережено на цьому пристрої');
  };

  return <BookmarksContext.Provider value={{ ids, toggle }}>{children}</BookmarksContext.Provider>;
}
