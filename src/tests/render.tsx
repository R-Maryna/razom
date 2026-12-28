import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from '@/app/routes';
import { SessionContext, type Member } from '@/features/auth/session';
import type { EventsApi } from '@/features/events/api';
import { EventsApiContext } from '@/features/events/eventsContext';
import { fixtureEventsApi } from '@/features/events/fixtures/fixtureEventsApi';

export function renderAt(
  path: string,
  { member = null, api = fixtureEventsApi, routeTree = routes }: { member?: Member | null; api?: EventsApi; routeTree?: RouteObject[] } = {},
) {
  const router = createMemoryRouter(routeTree, { initialEntries: [path] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <EventsApiContext.Provider value={api}>
        <SessionContext.Provider value={member}>
          <RouterProvider router={router} />
        </SessionContext.Provider>
      </EventsApiContext.Provider>
    </QueryClientProvider>,
  );
  return router;
}
