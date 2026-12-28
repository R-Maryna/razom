import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '@/app/routes';
import type { AuthApi } from '@/features/auth/authApi';
import { AuthProvider } from '@/features/auth/AuthProvider';
import type { Member } from '@/features/auth/session';
import type { EventsApi } from '@/features/events/api';
import { EventsApiContext } from '@/features/events/eventsContext';
import { fixtureEventsApi } from '@/features/events/fixtures/fixtureEventsApi';
import { SettlementsApiContext, type SettlementsApi } from '@/features/settlements/api';
import { fixtureSettlementsApi } from '@/features/settlements/fixtures';
import { fakeAuthApi } from './fakeAuthApi';

export function renderAt(
  path: string,
  { member = null, auth = fakeAuthApi({ member }), api = fixtureEventsApi, routeTree = routes, settlements = fixtureSettlementsApi }: { member?: Member | null; auth?: AuthApi; api?: EventsApi; routeTree?: RouteObject[]; settlements?: SettlementsApi } = {},
) {
  const router = createMemoryRouter(routeTree, { initialEntries: [path] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SettlementsApiContext.Provider value={settlements}>
        <EventsApiContext.Provider value={api}>
          <AuthProvider api={auth}>
            <RouterProvider router={router} />
          </AuthProvider>
        </EventsApiContext.Provider>
      </SettlementsApiContext.Provider>
    </QueryClientProvider>,
  );
  return router;
}
