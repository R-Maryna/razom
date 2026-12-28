import type { RouteObject } from 'react-router';
import { ErrorScreen } from '@/components/ui/ErrorScreen';
import { BookmarksProvider } from '@/features/bookmarks/BookmarksProvider';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { App } from './App';

export const routes: RouteObject[] = [
  {
    path: '*',
    element: (
      <ToastProvider>
        <BookmarksProvider>
          <App />
        </BookmarksProvider>
      </ToastProvider>
    ),
    errorElement: <ErrorScreen />,
  },
];
