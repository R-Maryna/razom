import { createContext, useContext } from 'react';

export interface Bookmarks {
  ids: string[];
  toggle: (id: string) => void;
}

export const BookmarksContext = createContext<Bookmarks | null>(null);

export function useBookmarks(): Bookmarks {
  const value = useContext(BookmarksContext);
  if (!value) throw new Error('BookmarksProvider відсутній');
  return value;
}
