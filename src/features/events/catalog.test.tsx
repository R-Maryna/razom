import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAt } from '@/tests/render';
import type { EventsApi } from './api';
import { PAGE_SIZE } from './CatalogPage';
import { demoEvents } from './fixtures/events';
import { fixtureEventsApi } from './fixtures/fixtureEventsApi';

const titles = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent);
const card = (title: string) => screen.getByRole('heading', { level: 3, name: title }).closest('article')!;

beforeEach(() => {
  window.scrollTo = vi.fn();
});

describe('фільтри', () => {
  it('показує майбутні опубліковані зустрічі за часом, без скасованих', async () => {
    renderAt('/');
    expect(await screen.findByText('7 подій')).toBeInTheDocument();
    expect(titles()[0]).toBe('Ранкова пробіжка в Гідропарку');
    expect(titles()).not.toContain('Співаємо разом');
  });

  it('шукає за текстом, поєднує з категорією та скидає', async () => {
    const user = userEvent.setup();
    const router = renderAt('/');
    await screen.findByText('7 подій');

    await user.type(screen.getByLabelText('Що шукаєте?'), 'ШАХИ');
    await user.click(screen.getByRole('button', { name: 'Знайти' }));
    expect(titles()).toEqual(['Карти, шахи та хороша компанія']);
    expect(screen.getByText('1 подія')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Знайти' })).toHaveFocus();
    expect(router.state.location.search).toContain('q=');

    await user.click(screen.getAllByRole('button', { name: 'Спорт' })[0]!);
    expect(screen.getByText('Зустрічей за цими умовами немає')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Скинути фільтри' })[0]!);
    expect(screen.getByText('7 подій')).toBeInTheDocument();
    expect(screen.getByLabelText('Що шукаєте?')).toHaveValue('');
  });

  it('фільтрує за датою з адресного рядка', async () => {
    renderAt('/?when=tomorrow');
    expect(await screen.findByText('2 події')).toBeInTheDocument();
    expect(screen.getByLabelText('Коли')).toHaveValue('tomorrow');
  });

  it('пропонує лише активні міста', () => {
    renderAt('/?city=kyiv');
    expect(within(screen.getByLabelText('Місто')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Рівне']);
  });

  it('довгий список відкривається частинами', async () => {
    const many = Array.from({ length: PAGE_SIZE + 3 }, (_, i) => ({ ...demoEvents[0]!, id: `e${i}` }));
    renderAt('/', { api: { ...fixtureEventsApi, listUpcoming: () => Promise.resolve(many) } });
    await screen.findByText(`${many.length} подій`);
    expect(titles()).toHaveLength(PAGE_SIZE);
    await userEvent.click(screen.getByRole('button', { name: 'Показати ще' }));
    expect(titles()).toHaveLength(many.length);
  });
});

describe('стани', () => {
  it('завантаження', () => {
    renderAt('/', { api: { ...fixtureEventsApi, listUpcoming: () => new Promise(() => {}) } });
    expect(screen.getByText('Завантаження зустрічей…')).toBeInTheDocument();
  });

  it('помилка з повторною спробою', async () => {
    const list = vi.fn<EventsApi['listUpcoming']>().mockRejectedValueOnce(new Error('net')).mockResolvedValue(demoEvents);
    renderAt('/', { api: { ...fixtureEventsApi, listUpcoming: list } });
    await userEvent.click(await screen.findByRole('button', { name: 'Спробувати ще раз' }));
    expect(await screen.findByText('7 подій')).toBeInTheDocument();
  });

  it('місць немає та скасовано', async () => {
    renderAt('/');
    await screen.findByText('7 подій');
    expect(within(card('Вечірня прогулянка набережною')).getByRole('button', { name: 'Місць немає' })).toBeDisabled();
  });

  it('скасована зустріч за прямим посиланням', async () => {
    renderAt('/events/demo-cancelled');
    expect(await screen.findByRole('button', { name: 'Скасовано' })).toBeDisabled();
    expect(screen.getByText('Організатор скасував цю зустріч.')).toBeInTheDocument();
  });

  it('невідома зустріч', async () => {
    renderAt('/events/nope');
    expect(await screen.findByRole('heading', { name: 'Зустріч не знайдено' })).toBeInTheDocument();
  });
});

describe('фото', () => {
  it('показує фото, а без нього — заставку категорії', async () => {
    renderAt('/');
    await screen.findByText('7 подій');
    expect(card('Кава та нові знайомства').querySelector('img')).toHaveAttribute('src', expect.stringContaining('coffee'));
    const without = card('Вечірня прогулянка набережною');
    expect(without.querySelector('img')).toBeNull();
    expect(within(without).getByText('Прогулянки')).toBeInTheDocument();
  });

  it('при помилці завантаження показує заставку', async () => {
    renderAt('/');
    await screen.findByText('7 подій');
    fireEvent.error(card('Кава та нові знайомства').querySelector('img')!);
    expect(within(card('Кава та нові знайомства')).getByText('Кава')).toBeInTheDocument();
  });
});

describe('гість і вхід', () => {
  it('«Приєднатися» веде на реєстрацію у вікні й повертає до зустрічі', async () => {
    const router = renderAt('/');
    await screen.findByText('7 подій');
    await userEvent.click(within(card('Кава та нові знайомства')).getByRole('link', { name: 'Приєднатися' }));
    const dialog = screen.getByRole('dialog', { name: 'Реєстрація' });
    expect(router.state.location.search).toBe('?returnTo=%2Fevents%2Fdemo-1');
    expect(dialog).toHaveTextContent('Щоб приєднатися до зустрічі');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Закрити' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/');
  });

  it('«Деталі» відкривають вікно поверх каталогу', async () => {
    renderAt('/');
    await screen.findByText('7 подій');
    await userEvent.click(screen.getByRole('link', { name: 'Деталі: Кава та нові знайомства' }));
    expect(await screen.findByRole('dialog', { name: 'Кава та нові знайомства' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Життя цікавіше разом.');
  });

  it.each(['/events/new', '/my-events'])('%s не відкривається гостю', (path) => {
    renderAt(path);
    expect(screen.getAllByRole('link', { name: 'Зареєструватися' }).length).toBeGreaterThan(1);
    expect(screen.queryByLabelText('Назва зустрічі')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Я організовую' })).not.toBeInTheDocument();
  });

  it('форми входу перевіряють поля й не імітують успіх', async () => {
    renderAt('/register');
    await userEvent.click(screen.getByRole('button', { name: 'Отримати код' }));
    expect(await screen.findByText('Потрібна ваша згода')).toBeInTheDocument();
    expect(screen.getByLabelText(/Приймаю умови/)).not.toBeChecked();

    await userEvent.type(screen.getByLabelText('Ваше імʼя'), 'Олена');
    await userEvent.type(screen.getByLabelText('Електронна пошта'), 'olena@example.com');
    await userEvent.click(screen.getByLabelText(/Приймаю умови/));
    await userEvent.click(screen.getByRole('button', { name: 'Отримати код' }));
    expect(await screen.findByText(/лист не надіслано, профіль не створено/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Увійти' })).toBeInTheDocument();
  });

  it('збережені залишаються на пристрої', async () => {
    renderAt('/');
    await screen.findByText('7 подій');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти: Кава та нові знайомства' }));
    expect(localStorage.getItem('razom.guestBookmarks')).toBe('["demo-1"]');
    await userEvent.click(screen.getByRole('link', { name: 'Збережені' }));
    expect(await screen.findByRole('heading', { level: 3, name: 'Кава та нові знайомства' })).toBeInTheDocument();
  });

  it('«Аа» збільшує текст і запам’ятовується', async () => {
    renderAt('/');
    await userEvent.click(screen.getByRole('button', { name: 'Аа — більший текст' }));
    expect(document.documentElement).toHaveClass('big-text');
    expect(localStorage.getItem('razom.bigText')).toBe('true');
  });
});

describe('учасник (лише в тестах)', () => {
  const member = { name: 'Оля', joinedIds: ['demo-1'], organizedIds: ['demo-3'] };

  it('бачить свої стани та вкладки', async () => {
    renderAt('/my-events', { member });
    expect(await screen.findByRole('button', { name: '✓ Ви учасник' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Я організовую' }));
    expect(await screen.findByRole('button', { name: 'Ви організатор' })).toBeDisabled();
  });

  it('бачить форму створення з помилками перевірки', async () => {
    renderAt('/events/new', { member });
    await userEvent.click(screen.getByRole('button', { name: 'Створити зустріч' }));
    expect(await screen.findByText('Назва: від 3 до 100 знаків')).toBeInTheDocument();
    expect(screen.getByLabelText('Назва зустрічі')).toHaveAttribute('aria-invalid', 'true');
  });
});
