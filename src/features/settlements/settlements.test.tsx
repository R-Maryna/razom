import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAuthApi } from '@/tests/fakeAuthApi';
import { renderAt } from '@/tests/render';
import type { SettlementsApi } from './api';
import { fixtureSettlements, fixtureSettlementsApi } from './fixtures';
import { PILOT, type Settlement } from './types';

beforeEach(() => {
  window.scrollTo = vi.fn();
});

const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const trigger = () => screen.getByRole('button', { name: /^Населений пункт Рівне/ });
const input = () => screen.getByRole('combobox', { name: 'Пошук за назвою' });
const options = () => within(screen.getByRole('listbox')).queryAllByRole('option');

async function openPicker(patch: Partial<SettlementsApi> = {}) {
  const api = { ...fixtureSettlementsApi, search: vi.fn(fixtureSettlementsApi.search), ...patch };
  const router = renderAt('/', { settlements: api });
  await userEvent.click(trigger());
  return { api, router };
}

describe('пошук населеного пункту в каталозі', () => {
  it('показує популярні міста; порожній запит і одна літера не шукаються', async () => {
    const { api } = await openPicker();
    expect(input()).toHaveFocus();
    await waitFor(() => expect(options()).toHaveLength(4));
    expect(screen.getByText('Популярні міста')).toBeInTheDocument();
    await userEvent.type(input(), '  р ');
    expect(screen.getByText('Популярні міста')).toBeInTheDocument();
    expect(api.search).not.toHaveBeenCalled();
  });

  it('однакові назви не зливаються; без підтвердження каталог не змінюється, фокус повертається', async () => {
    const { router } = await openPicker();
    await userEvent.type(input(), 'Рівне');
    await waitFor(() => expect(options()).toHaveLength(3));
    expect(screen.getByRole('option', { name: /Село · Волинська область · Ковельський район/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: /Волинська/ }));
    expect(screen.getByText('«Разом» ще не запущено тут.')).toBeInTheDocument();
    await press('Закрити');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.search).toBe('');
    expect(trigger()).toHaveFocus();
  });

  it('клавіатура: стрілки, Enter обирає, але не підтверджує; незапущене місто — порожній каталог', async () => {
    const { router } = await openPicker();
    await userEvent.type(input(), 'Рівне');
    await waitFor(() => expect(options()).toHaveLength(3));
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(input()).toHaveAttribute('aria-activedescendant', options()[1]!.id);
    await userEvent.keyboard('{Enter}');
    expect(options()[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(router.state.location.search).toBe('');

    await press('Підтвердити');
    expect(router.state.location.search).toBe(`?place=${fixtureSettlements[1]!.id}`);
    expect(await screen.findByRole('heading', { name: '«Разом» ще не запущено тут' })).toBeInTheDocument();
    await press(`Показати зустрічі: ${PILOT.name}`);
    expect(router.state.location.search).toBe('');
  });

  it('немає збігів та очищення', async () => {
    await openPicker();
    await userEvent.type(input(), 'Щщщщ');
    expect(await screen.findByText('Населений пункт не знайдено')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Очистити пошук' })[1]!);
    expect(input()).toHaveValue('');
  });

  it('помилка мережі та повторна спроба', async () => {
    const search = vi
      .fn<SettlementsApi['search']>(fixtureSettlementsApi.search)
      .mockRejectedValueOnce(new Error('offline'));
    await openPicker({ search });
    await userEvent.type(input(), 'Луцьк');
    expect(await screen.findByText('Перевірте інтернет і спробуйте ще раз.')).toBeInTheDocument();
    await press('Спробувати ще раз');
    await waitFor(() => expect(options()).toHaveLength(1));
  });

  it('запізніла відповідь не перекриває новішу, а старий запит скасовується', async () => {
    let release = () => {};
    let signal: AbortSignal | undefined;
    const slow = fixtureSettlements.filter((s) => s.name === 'Рівне');
    const search: SettlementsApi['search'] = (query, s) => {
      if (query !== 'Рівне') return fixtureSettlementsApi.search(query);
      signal = s;
      return new Promise<{ items: Settlement[]; more: boolean }>((resolve) => {
        release = () => resolve({ items: slow, more: false });
      });
    };
    await openPicker({ search });
    await userEvent.type(input(), 'Рівне');
    await waitFor(() => expect(signal).toBeDefined());
    await userEvent.clear(input());
    await userEvent.type(input(), 'Львів');
    await waitFor(() => expect(options().map((o) => o.textContent)).toEqual([expect.stringContaining('Львів')]));
    release();
    expect(signal?.aborted).toBe(true);
    expect(options()).toHaveLength(1);
  });
});

describe('створення зустрічі', () => {
  const member = { name: 'Оля', joinedIds: [], organizedIds: [] };

  it('бере населений пункт із профілю; поки новий вибір не підтверджено, публікувати не можна', async () => {
    renderAt('/events/new', { auth: fakeAuthApi({ member }) });
    const publish = await screen.findByRole('button', { name: 'Створити зустріч' });
    expect(publish).toBeEnabled();
    expect(screen.queryByRole('combobox', { name: 'Пошук за назвою' })).not.toBeInTheDocument();

    await press('Змінити');
    expect(input()).toHaveFocus();
    expect(publish).toBeDisabled();
    await userEvent.type(input(), 'Львів');
    await userEvent.click(await screen.findByRole('option', { name: /Львів/ }));
    expect(screen.getByText(/доступне тільки в населеному пункті Рівне/)).toBeInTheDocument();
    await press('Скасувати');
    expect(screen.getByRole('button', { name: 'Змінити' })).toHaveFocus();
    expect(publish).toBeEnabled();

    await press('Змінити');
    await userEvent.type(input(), 'Львів');
    await userEvent.click(await screen.findByRole('option', { name: /Львів/ }));
    await press('Підтвердити');
    expect(publish).toBeDisabled();
    expect(screen.getByText(/Публікація тут поки недоступна/)).toBeInTheDocument();
  });
});
