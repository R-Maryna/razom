import type { RouteObject } from 'react-router';
import { ErrorScreen } from '@/components/ui/ErrorScreen';
import { AppLayout } from './AppLayout';
import { HomePage } from './HomePage';
import { NotFoundPage } from './NotFoundPage';
import { PlaceholderPage } from './PlaceholderPage';

/** Маршрути з docs/03-architecture.md, які ще чекають на свої етапи. */
export const placeholderRoutes = [
  { path: 'events/new', title: 'Створити зустріч' },
  { path: 'events/:id', title: 'Деталі зустрічі' },
  { path: 'events/:id/edit', title: 'Редагувати зустріч' },
  { path: 'saved', title: 'Збережені зустрічі' },
  { path: 'my-events', title: 'Мої зустрічі' },
  { path: 'login', title: 'Вхід' },
  { path: 'register', title: 'Реєстрація' },
  { path: 'auth/callback', title: 'Завершення входу' },
  { path: 'onboarding', title: 'Заповнення профілю' },
  { path: 'profile', title: 'Профіль' },
  { path: 'terms', title: 'Умови користування' },
  { path: 'privacy', title: 'Політика приватності' },
  { path: 'safety', title: 'Безпека зустрічей' },
  { path: 'contact', title: 'Контакти' },
];

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: <ErrorScreen />,
    children: [
      { index: true, element: <HomePage /> },
      ...placeholderRoutes.map(({ path, title }) => ({
        path,
        element: <PlaceholderPage title={title} />,
      })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
