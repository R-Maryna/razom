import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppErrorBoundary } from './AppErrorBoundary';
import { createQueryClient } from './queryClient';
import { placeholderRoutes, routes } from './routes';

function renderAt(path: string, routeTree: RouteObject[] = routes) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter(routeTree, { initialEntries: [path] })} />
    </QueryClientProvider>,
  );
}

function Broken(): never {
  throw new Error('секретні деталі');
}

beforeEach(() => {
  window.scrollTo = vi.fn();
});

describe('маршрути', () => {
  it('головна показує слоган і демодані через EventsApi', async () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Життя цікавіше разом.');
    expect(await screen.findByText('Демонстраційних зустрічей завантажено: 6')).toBeInTheDocument();
  });

  it.each(placeholderRoutes)('/$path → $title', ({ path, title }) => {
    renderAt(`/${path.replace(':id', 'demo-1')}`);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title);
  });

  it('невідома адреса показує 404', () => {
    renderAt('/nemaie/takoi');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Сторінку не знайдено');
  });
});

describe('обробка помилок', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('помилка сторінки не розкриває деталей', () => {
    renderAt('/', [{ ...routes[0], index: false, children: [{ index: true, element: <Broken /> }] }]);
    expect(screen.getByRole('alert')).toHaveTextContent('Щось пішло не так');
    expect(document.body).not.toHaveTextContent('секретні деталі');
  });

  it('помилка поза роутером не залишає порожній екран', () => {
    render(
      <AppErrorBoundary>
        <Broken />
      </AppErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Щось пішло не так');
  });
});
