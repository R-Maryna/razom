import type { RouteObject } from 'react-router';
import { AuthPage } from '@/features/auth/AuthPage';
import { CallbackPage } from '@/features/auth/CallbackPage';
import { CatalogPage } from '@/features/events/CatalogPage';
import { CreateEventPage } from '@/features/events/CreateEventPage';
import { EditEventPage } from '@/features/events/EditEventPage';
import { EventDetails } from '@/features/events/EventDetails';
import { MyEventsPage } from '@/features/events/MyEventsPage';
import { SavedPage } from '@/features/events/SavedPage';
import { OnboardingPage } from '@/features/profile/OnboardingPage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { NotFoundPage } from './NotFoundPage';
import { PlaceholderPage } from './PlaceholderPage';
import { placeholders } from './placeholders';

const framed = (dialog: boolean): RouteObject[] => [
  { path: '/events/new', element: <CreateEventPage dialog={dialog} /> },
  { path: '/events/:id', element: <EventDetails dialog={dialog} /> },
  { path: '/events/:id/edit', element: <EditEventPage dialog={dialog} /> },
  { path: '/login', element: <AuthPage mode="login" dialog={dialog} /> },
  { path: '/register', element: <AuthPage mode="register" dialog={dialog} /> },
  { path: '/onboarding', element: <OnboardingPage dialog={dialog} /> },
];

export const dialogRoutes: RouteObject[] = [...framed(true), { path: '*', element: null }];

export const pageRoutes: RouteObject[] = [
  { path: '/', element: <CatalogPage /> },
  { path: '/saved', element: <SavedPage /> },
  { path: '/my-events', element: <MyEventsPage /> },
  { path: '/profile', element: <ProfilePage /> },
  { path: '/auth/callback', element: <CallbackPage /> },
  ...framed(false),
  ...placeholders.map(({ path, title }) => ({ path, element: <PlaceholderPage title={title} /> })),
  { path: '*', element: <NotFoundPage /> },
];
