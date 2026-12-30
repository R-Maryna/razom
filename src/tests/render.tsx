import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AppLayout } from '@/app/AppLayout';
import { NotFoundPage } from '@/app/NotFoundPage';
import { PlaceholderPage } from '@/app/PlaceholderPage';
import { placeholders } from '@/app/placeholders';
import { ToastProvider } from '@/components/ui/ToastProvider';
import type { AuthApi } from '@/features/auth/authApi';
import { AuthPage } from '@/features/auth/AuthPage';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { AuthErrorPage } from '@/features/auth/AuthErrorPage';
import type { Member } from '@/features/auth/session';
import { BookmarksProvider } from '@/features/bookmarks/BookmarksProvider';
import type { EventsApi } from '@/features/events/api';
import { CatalogPage } from '@/features/events/CatalogPage';
import { CreateEventPage } from '@/features/events/CreateEventPage';
import { EditEventPage } from '@/features/events/EditEventPage';
import { EventDetails } from '@/features/events/EventDetails';
import { EventsApiContext } from '@/features/events/eventsContext';
import { fixtureEventsApi } from '@/features/events/fixtures/fixtureEventsApi';
import { MyEventsPage } from '@/features/events/MyEventsPage';
import { SavedPage } from '@/features/events/SavedPage';
import { ConsentPage } from '@/features/connections/ConsentPage';
import { OnboardingPage } from '@/features/profile/OnboardingPage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { SettlementsApiContext, type SettlementsApi } from '@/features/settlements/api';
import { fixtureSettlementsApi } from '@/features/settlements/fixtures';
import { PageProvider } from '@/lib/navigation';
import { fakeAuthApi } from './fakeAuthApi';
import { location, reset, useEntry } from './fakeRouter';

/** Відповідає файлам у src/app. */
function view(url: string, dialog: boolean): ReactNode {
  const path = url.split('?')[0]!;
  if (path === '/') return <CatalogPage />;
  if (path === '/saved') return <SavedPage />;
  if (path === '/my-events') return <MyEventsPage />;
  if (path === '/oauth/consent') return <ConsentPage />;
  if (path === '/profile') return <ProfilePage />;
  if (path === '/auth/error') return <AuthErrorPage />;
  if (path === '/login') return <AuthPage mode="login" dialog={dialog} />;
  if (path === '/forgot-password') return <ForgotPasswordPage dialog={dialog} />;
  if (path === '/register') return <AuthPage mode="register" dialog={dialog} />;
  if (path === '/onboarding') return <OnboardingPage dialog={dialog} />;
  if (path === '/events/new') return <CreateEventPage dialog={dialog} />;
  const event = path.match(/^\/events\/([^/]+)(\/edit)?$/);
  if (event) return event[2] ? <EditEventPage id={event[1]!} dialog={dialog} /> : <EventDetails id={event[1]!} dialog={dialog} />;
  const placeholder = placeholders.find((p) => p.path === path);
  return placeholder ? <PlaceholderPage title={placeholder.title} /> : <NotFoundPage />;
}

function Screen() {
  const { url, pageUrl } = useEntry();
  return <AppLayout dialog={url === pageUrl ? null : view(url, true)}>{view(pageUrl, false)}</AppLayout>;
}

export function renderAt(
  path: string,
  { member = null, auth = fakeAuthApi({ member }), api = fixtureEventsApi, settlements = fixtureSettlementsApi }: { member?: Member | null; auth?: AuthApi; api?: EventsApi; settlements?: SettlementsApi } = {},
) {
  reset(path);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <SettlementsApiContext.Provider value={settlements}>
        <EventsApiContext.Provider value={api}>
          <AuthProvider api={auth}>
            <ToastProvider>
              <BookmarksProvider>
                <PageProvider>
                  <Screen />
                </PageProvider>
              </BookmarksProvider>
            </ToastProvider>
          </AuthProvider>
        </EventsApiContext.Provider>
      </SettlementsApiContext.Provider>
    </QueryClientProvider>,
  );
  return {
    state: {
      get location() {
        const { pathname, search } = location();
        return { pathname, search };
      },
    },
  };
}
