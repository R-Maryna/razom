import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderAt } from '@/tests/render';
import RouteError from './error';
import GlobalError from './global-error';
import { placeholders } from './placeholders';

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
  it('помилка сторінки не розкриває деталей', () => {
    render(<RouteError />);
    expect(screen.getByRole('alert')).toHaveTextContent('Щось пішло не так');
  });

  it('помилка оболонки не залишає порожній екран', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}); // <html> усередині тестового контейнера
    render(<GlobalError />);
    expect(screen.getByRole('alert')).toHaveTextContent('Щось пішло не так');
    vi.restoreAllMocks();
  });
});
