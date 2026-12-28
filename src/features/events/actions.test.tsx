import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PILOT } from '@/features/settlements/types';
import { fakeAuthApi } from '@/tests/fakeAuthApi';
import { renderAt } from '@/tests/render';
import type { EventsApi } from './api';
import { EventsFailure } from './errors';
import { demoEvents, kyivAt } from './fixtures/events';
import { fixtureEventsApi } from './fixtures/fixtureEventsApi';

const member = (joinedIds: string[] = [], organizedIds: string[] = []) => ({ name: 'Оля', joinedIds, organizedIds });
const ok = () => Promise.resolve();

function fakeEvents(patch: Partial<EventsApi> = {}) {
  return {
    ...fixtureEventsApi,
    listBookmarks: () => Promise.resolve([]),
    listBlocked: () => Promise.resolve([]),
    participants: () => Promise.resolve([{ id: 'p', name: 'Петро' }]),
    join: vi.fn(ok),
    leave: vi.fn(ok),
    createDraft: vi.fn(() => Promise.resolve('new-id')),
    update: vi.fn(ok),
    publish: vi.fn(ok),
    setCover: vi.fn(ok),
    cancel: vi.fn(ok),
    block: vi.fn(ok),
    report: vi.fn(ok),
    addBookmark: vi.fn(ok),
    ...patch,
  } satisfies EventsApi;
}

const press = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }));
const fill = (label: string, value: string) => userEvent.type(screen.getByLabelText(label), value);

beforeEach(() => {
  window.scrollTo = vi.fn();
});

describe('участь', () => {
  it('записує лише після підтвердження', async () => {
    const api = fakeEvents();
    renderAt('/events/demo-1', { member: member(), api });
    await press('Підтвердити участь');
    expect(api.join).toHaveBeenCalledWith('demo-1');
    expect(await screen.findByText('Ви приєдналися')).toBeInTheDocument();
  });

  it('пояснює відмову сервера й перечитує зустріч', async () => {
    const getById = vi.fn(fixtureEventsApi.getById);
    const api = fakeEvents({ getById, join: vi.fn(() => Promise.reject(new EventsFailure('EVENT_FULL'))) });
    renderAt('/events/demo-1', { member: member(), api });
    await press('Підтвердити участь');
    expect(await screen.findByText('На жаль, вільних місць уже немає.')).toBeInTheDocument();
    await waitFor(() => expect(getById.mock.calls.length).toBeGreaterThan(1));
  });

  it('відмова від участі потребує підтвердження', async () => {
    const api = fakeEvents();
    renderAt('/events/demo-1', { member: member(['demo-1']), api });
    await press('Скасувати участь');
    expect(api.leave).not.toHaveBeenCalled();
    await press('Так, скасувати участь');
    expect(api.leave).toHaveBeenCalledWith('demo-1');
  });
});

describe('організатор і безпека', () => {
  it('бачить учасників і скасовує з попередженням', async () => {
    const api = fakeEvents();
    renderAt('/events/demo-3', { member: member([], ['demo-3']), api });
    expect(await screen.findByText('Петро', { selector: 'li' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Поскаржитися' })).not.toBeInTheDocument();
    await press('Скасувати зустріч');
    expect(screen.getByText(/сайт поки не надсилає повідомлень/)).toBeInTheDocument();
    await press('Так, скасувати зустріч');
    expect(api.cancel).toHaveBeenCalledWith('demo-3');
  });

  it('учасник може поскаржитися й заблокувати', async () => {
    const api = fakeEvents();
    renderAt('/events/demo-1', { member: member(), api });
    await press('Поскаржитися');
    await userEvent.selectOptions(screen.getByLabelText('Причина скарги'), 'unsafe');
    await press('Надіслати скаргу');
    expect(api.report).toHaveBeenCalledWith('demo-1', 'unsafe', '');
    await press('Заблокувати організатора');
    await press('Так, заблокувати');
    expect(api.block).toHaveBeenCalledWith('demo-owner');
  });

  it('зустрічі заблокованого зникають із каталогу', async () => {
    renderAt('/', { member: member(), api: fakeEvents({ listBlocked: () => Promise.resolve([{ id: 'demo-owner', name: 'Х' }]) }) });
    expect(await screen.findByText('0 подій')).toBeInTheDocument();
  });

  it('чужу зустріч редагувати не дає', async () => {
    renderAt('/events/demo-1/edit', { member: member(), api: fakeEvents() });
    expect(await screen.findByText('Редагувати зустріч може лише її організатор.')).toBeInTheDocument();
  });
});

describe('форма', () => {
  it('публікує після підтвердження; час переводиться з київського в UTC', async () => {
    const api = fakeEvents();
    const router = renderAt('/events/new', { member: member(), api });
    await screen.findByLabelText('Назва зустрічі');
    const day = kyivAt(3, '12:00').slice(0, 10);
    await fill('Назва зустрічі', 'Граємо в шахи');
    await fill('Дата', day);
    await fill('Місце (громадське, не домашня адреса)', 'Бібліотека');
    await fill('Опис', 'Приходьте пограти в шахи.');
    await press('Створити зустріч');
    expect(api.createDraft).not.toHaveBeenCalled();
    await press('Так, опублікувати');
    expect(api.createDraft).toHaveBeenCalledWith(expect.objectContaining({ startsAt: kyivAt(3, '14:00'), capacity: 8 }));
    expect(api.publish).toHaveBeenCalledWith('new-id');
    await waitFor(() => expect(router.state.location.pathname).toBe('/events/new-id'));
  });

  it('за наявності учасників не дає міняти місце й зберігає точний час', async () => {
    const event = demoEvents.find((e) => e.id === 'demo-3')!;
    const api = fakeEvents();
    renderAt('/events/demo-3/edit', { member: member([], ['demo-3']), api });
    expect(await screen.findByLabelText('Місце (громадське, не домашня адреса)')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Категорія')).toBeDisabled();
    await fill('Назва зустрічі', '!');
    await press('Зберегти зміни');
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith(
        'demo-3',
        expect.objectContaining({ categoryId: 'games', settlementId: PILOT.id, place: 'Бібліотека', startsAt: event.startsAt }),
      ),
    );
    expect(api.publish).not.toHaveBeenCalled();
  });
});

describe('збережені учасника', () => {
  it('гостьові переносяться лише за кнопкою', async () => {
    localStorage.setItem('razom.guestBookmarks', '["demo-1"]');
    const api = fakeEvents();
    renderAt('/saved', { auth: fakeAuthApi({ member: member() }), api });
    const button = await screen.findByRole('button', { name: 'Додати в мій акаунт' });
    expect(api.addBookmark).not.toHaveBeenCalled();
    await userEvent.click(button);
    expect(api.addBookmark).toHaveBeenCalledWith('demo-1');
    await waitFor(() => expect(localStorage.getItem('razom.guestBookmarks')).toBe('[]'));
    expect(within(document.body).queryByRole('button', { name: 'Додати в мій акаунт' })).not.toBeInTheDocument();
  });
});
