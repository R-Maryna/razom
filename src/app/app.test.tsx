import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '@/tests/render';
import { AppErrorBoundary } from './AppErrorBoundary';
import { placeholders } from './placeholders';
import { routes } from './routes';

function Broken(): never {
  throw new Error('секретні деталі');
}

beforeEach(() => {
  window.scrollTo = vi.fn();
});

describe('маршрути', () => {
  it('головна має затверджені слоган і підзаголовок', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Життя цікавіше разом.');
    expect(screen.getByText('Знайди компанію для того, що любиш. У твоєму місті.')).toBeInTheDocument();
  });

  it.each(placeholders)('$path → $title', ({ path, title }) => {
    renderAt(path.replace(':id', 'demo-1'));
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
    renderAt('/', { routeTree: [{ ...routes[0]!, element: <Broken /> }] });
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
