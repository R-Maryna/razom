// @vitest-environment node
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member } from '@/features/auth/session';
import type { EventsApi } from '@/features/events/api';
import { EventsFailure } from '@/features/events/errors';
import type { EventSummary } from '@/features/events/types';
import { PILOT } from '@/features/settlements/types';
import { addDays, kyivDay, kyivToUtc } from '@/lib/dates';
import { authenticate, type Connection } from '@/lib/mcp/auth';
import { OPTIONS, POST } from './route';

const api = vi.hoisted(() => ({
  listUpcoming: vi.fn<EventsApi['listUpcoming']>(),
  listByIds: vi.fn<EventsApi['listByIds']>(),
  getById: vi.fn<EventsApi['getById']>(),
  listBlocked: vi.fn<EventsApi['listBlocked']>(),
  listBookmarks: vi.fn<EventsApi['listBookmarks']>(),
  join: vi.fn<EventsApi['join']>(),
  leave: vi.fn<EventsApi['leave']>(),
  cancel: vi.fn<EventsApi['cancel']>(),
  createDraft: vi.fn<EventsApi['createDraft']>(),
  publish: vi.fn<EventsApi['publish']>(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/mcp/auth', async (original) => ({ ...(await original<object>()), authenticate: vi.fn() }));
vi.mock('@/features/events/supabaseEventsApi', () => ({ createSupabaseEventsApi: () => api }));

const rpc = vi.fn(() => Promise.resolve({ data: null, error: null }));
let member: Member | null;

const inDays = (days: number, time = '12:00') => kyivToUtc(addDays(kyivDay(new Date()), days), time)!;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const event = (n: number, extra: Partial<EventSummary> = {}): EventSummary => ({
  id: id(n), title: `Зустріч ${n}`, description: 'Граємо в шахи на свіжому повітрі.', categoryId: 'games', settlement: PILOT,
  place: 'Бібліотека', startsAt: inDays(1), capacity: 5, participantCount: 2, organizerName: 'Олена', ownerId: 'owner-secret',
  coverFile: 'owner-secret/file.jpg', coverPath: 'http://localhost/owner-secret/file.jpg', accessibilityNote: 'Вхід без сходів.',
  status: 'published', ...extra,
});

type Answer = { action: 'accept' | 'decline' | 'cancel'; content?: Record<string, boolean> };
/** З answer застосунок показує форму й відповідає так, як людина. */
async function connect(answer?: Answer, asked: string[] = []) {
  const client = new Client({ name: 'test', version: '1' }, { versionNegotiation: { mode: 'auto' }, capabilities: answer ? { elicitation: { form: {} } } : {} });
  if (answer) {
    client.setRequestHandler('elicitation/create', (request) => {
      asked.push(request.params.message);
      return Promise.resolve(answer);
    });
  }
  await client.connect(
    new StreamableHTTPClientTransport(new URL('http://localhost:3000/mcp'), { fetch: (url, init) => POST(new Request(url, init)) }),
  );
  return client;
}
async function call(name: string, args: Record<string, unknown> = {}, answer?: Answer, asked?: string[]) {
  const result = await (await connect(answer, asked)).callTool({ name, arguments: args });
  return { error: result.isError === true, data: result.structuredContent as Record<string, unknown>, raw: JSON.stringify(result) };
}
const ids = (data: Record<string, unknown>) => (data.meetings as { id: string }[]).map((m) => m.id);

beforeEach(() => {
  vi.resetAllMocks();
  rpc.mockResolvedValue({ data: null, error: null });
  api.listBlocked.mockResolvedValue([]);
  member = { name: 'Оля', joinedIds: [id(8)], organizedIds: [id(9)] };
  vi.mocked(authenticate).mockResolvedValue({
    client: { rpc } as unknown as Connection['client'],
    member: () => Promise.resolve(member),
  });
});

describe('доступ до MCP', () => {
  const post = () => POST(new Request('http://localhost:3000/mcp', { method: 'POST', body: '{}' }));

  it('без чинного токена підказує, де увійти; збій Supabase не просить входити знову', async () => {
    vi.mocked(authenticate).mockResolvedValueOnce(null).mockResolvedValueOnce(undefined);
    const refused = await post();
    expect(refused.status).toBe(401);
    expect(refused.headers.get('www-authenticate')).toContain('resource_metadata="http://localhost:3000/.well-known/oauth-protected-resource/mcp"');
    expect((await post()).status).toBe(503);
  });

  it('відхиляє завеликий запит і відповідає на CORS preflight', async () => {
    const big = new Request('http://localhost:3000/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { x: 'x'.repeat(70_000) } }),
    });
    expect((await POST(big)).status).toBe(413);
    expect(OPTIONS().headers.get('access-control-allow-origin')).toBe('*');
  });

  it('без завершеного профілю нічого не робить', async () => {
    member = null;
    const result = await call('join_meeting', { id: id(1), confirm: true });
    expect(result.raw).toContain('/onboarding');
    expect(api.join).not.toHaveBeenCalled();
  });
});

describe('перегляд через MCP', () => {
  it('позначає інструменти, що змінюють дані', async () => {
    const { tools } = await (await connect()).listTools();
    expect(tools.filter((t) => !t.annotations?.readOnlyHint).map((t) => t.name)).toEqual(['join_meeting', 'leave_meeting', 'create_meeting', 'cancel_meeting']);
  });

  it('фільтрує так само, як каталог, і за датами та місцями', async () => {
    const lviv = { ...PILOT, id: 'UA46060250010015970', name: 'Львів' };
    api.listBlocked.mockResolvedValue([{ id: 'blocked', name: 'Хтось' }]);
    api.listUpcoming.mockResolvedValue([
      event(1),
      event(2, { startsAt: inDays(10), categoryId: 'coffee', description: 'Кава й розмови надворі.' }),
      event(3, { participantCount: 5 }),
      event(4, { settlement: lviv }),
      event(5, { settlement: { ...lviv, is_launched: false } }),
      event(6, { ownerId: 'blocked' }),
    ]);
    const search = async (args = {}) => ids((await call('search_meetings', args)).data);
    expect(await search()).toEqual([id(1), id(3), id(4), id(2)]);
    expect(await search({ query: 'ШАХ' })).toEqual([id(1), id(3), id(4)]);
    expect(await search({ settlement: 'рівне' })).toEqual([id(1), id(3), id(2)]);
    expect(await search({ category: 'coffee' })).toEqual([id(2)]);
    expect(await search({ when: 'tomorrow', with_free_places: true, settlement: 'Рівне' })).toEqual([id(1)]);
    const tenth = kyivDay(new Date(inDays(10)));
    expect(await search({ from: tenth, to: tenth })).toEqual([id(2)]);
    expect(await search({ settlement: 'Київ' })).toEqual([]);
  });

  it('ділить довгий список на сторінки', async () => {
    api.listUpcoming.mockResolvedValue(Array.from({ length: 25 }, (_, i) => event(i + 1)));
    const first = (await call('search_meetings')).data;
    expect([ids(first).length, first.total, first.next_offset]).toEqual([20, 25, 20]);
    const second = (await call('search_meetings', { offset: 20 })).data;
    expect([ids(second).length, second.next_offset]).toEqual([5, undefined]);
  });

  it('віддає деталі без id власника та шляху фото', async () => {
    api.getById.mockResolvedValue(event(1));
    const { data, raw } = await call('get_meeting', { id: id(1) });
    expect(data).toMatchObject({ organizer: 'Олена', status: 'open', url: `http://localhost:3000/events/${id(1)}` });
    expect(data.starts_at_kyiv).toMatch(/T12:00$/);
    expect(raw).not.toContain('owner-secret');
  });

  it('показує власні зустрічі за роллю та періодом', async () => {
    api.listBookmarks.mockResolvedValue([id(1)]);
    api.listByIds.mockImplementation((list) =>
      Promise.resolve(list.map((x) => ({ ...event(1), id: x, ...(x === id(9) ? { status: 'cancelled' as const } : {}) }))),
    );
    expect(ids((await call('my_meetings', { role: 'joined' })).data)).toEqual([id(8)]);
    expect(ids((await call('my_meetings', { role: 'saved' })).data)).toEqual([id(1)]);
    expect(ids((await call('my_meetings', { role: 'organized' })).data)).toEqual([]);
    expect(ids((await call('my_meetings', { role: 'organized', period: 'cancelled' })).data)).toEqual([id(9)]);
  });

  it('не розкриває текст невідомої помилки', async () => {
    api.listUpcoming.mockRejectedValue(new Error('db secret'));
    const failed = await call('search_meetings');
    expect(failed.error).toBe(true);
    expect(failed.raw).not.toContain('db secret');
  });
});

describe('зміни через MCP', () => {
  it.each([
    ['join_meeting', 1, api.join],
    ['leave_meeting', 8, api.leave],
  ])('%s: спершу питає, змінює лише після confirm', async (tool, n, action) => {
    api.getById.mockResolvedValue(event(n));
    expect((await call(tool, { id: id(n) })).data).toMatchObject({ done: false, meeting: { id: id(n) } });
    expect((await call(tool, { id: id(n), confirm: false })).data.done).toBe(false);
    expect(action).not.toHaveBeenCalled();
    expect((await call(tool, { id: id(n), confirm: true })).data.done).toBe(true);
    expect(action).toHaveBeenCalledExactlyOnceWith(id(n));
  });

  it.each([
    ['join_meeting', 1, { participantCount: 5 }, 'full'],
    ['join_meeting', 1, { status: 'cancelled' }, 'cancelled'],
    ['join_meeting', 9, {}, 'organizer'],
    ['leave_meeting', 1, {}, 'open'],
    ['leave_meeting', 8, { startsAt: '2026-01-01T10:00:00Z' }, 'ended'],
    ['cancel_meeting', 1, {}, 'Only the organiser'],
    ['cancel_meeting', 9, { startsAt: '2026-01-01T10:00:00Z' }, 'has not started'],
  ] as const)('%s відмовляє: %#', async (tool, n, extra, reason) => {
    api.getById.mockResolvedValue(event(n, extra));
    const result = await call(tool, { id: id(n), confirm: true });
    expect(result.error).toBe(true);
    expect(result.raw).toContain(reason);
    expect([api.join, api.leave, api.cancel].some((f) => f.mock.calls.length > 0)).toBe(false);
  });

  it('cancel_meeting: скасовує лише після згоди людини у формі', async () => {
    api.getById.mockResolvedValue(event(9));
    const refusals: Answer[] = [{ action: 'decline' }, { action: 'cancel' }, { action: 'accept', content: { agree: false } }];
    for (const answer of refusals) expect((await call('cancel_meeting', { id: id(9) }, answer)).data.done).toBe(false);
    expect(api.cancel).not.toHaveBeenCalled();
    const asked: string[] = [];
    expect((await call('cancel_meeting', { id: id(9) }, { action: 'accept', content: { agree: true } }, asked)).data.done).toBe(true);
    expect(asked).toEqual([expect.stringContaining('«Зустріч 9»')]);
    expect(api.cancel).toHaveBeenCalledExactlyOnceWith(id(9));
  });

  it('cancel_meeting: застосунок без форм отримує лише посилання, навіть із confirm', async () => {
    api.getById.mockResolvedValue(event(9));
    const result = await call('cancel_meeting', { id: id(9), confirm: true });
    expect(result.data).toMatchObject({ done: false, next: expect.stringContaining(`/events/${id(9)}`) as string });
    expect(api.cancel).not.toHaveBeenCalled();
  });

  it('не називає помилкою зміну, після якої не вдалося прочитати зустріч', async () => {
    api.createDraft.mockResolvedValue(id(1));
    api.getById.mockRejectedValue(new Error('network'));
    const result = await call('create_meeting', { ...draft(), confirm: true });
    expect(result.error).toBe(false);
    expect(result.data).toMatchObject({ done: true, id: id(1) });
  });

  it('передає відмову бази зрозумілим текстом', async () => {
    api.getById.mockResolvedValue(event(1));
    api.join.mockRejectedValue(new EventsFailure('EVENT_FULL'));
    expect((await call('join_meeting', { id: id(1), confirm: true })).raw).toContain('вільних місць уже немає');
  });

  const draft = () => ({
    title: 'Шахи в парку', description: 'Граємо в шахи надворі.', category: 'games', date: addDays(kyivDay(new Date()), 3), time: '18:30',
    place: 'Парк Шевченка', capacity: 6,
  });

  it('створює зустріч лише після підтвердження, з київським часом', async () => {
    api.createDraft.mockResolvedValue(id(1));
    api.getById.mockResolvedValue(event(1));
    expect((await call('create_meeting', draft())).data).toMatchObject({ done: false, meeting: { settlement: 'Рівне', place: 'Парк Шевченка' } });
    expect(api.createDraft).not.toHaveBeenCalled();
    expect((await call('create_meeting', { ...draft(), confirm: true })).data.done).toBe(true);
    expect(api.createDraft).toHaveBeenCalledWith(expect.objectContaining({ settlementId: PILOT.id, startsAt: inDays(3, '18:30'), capacity: 6 }));
    expect(api.publish).toHaveBeenCalledWith(id(1));
  });

  it('не приймає хибних даних і не лишає чернетку, якщо публікація не вдалася', async () => {
    for (const wrong of [{ title: 'Ой' }, { capacity: 51 }, { date: '2026-01-01' }, { time: '25:00' }]) {
      expect((await call('create_meeting', { ...draft(), ...wrong, confirm: true })).error).toBe(true);
    }
    expect(api.createDraft).not.toHaveBeenCalled();
    api.createDraft.mockResolvedValue(id(1));
    api.publish.mockRejectedValue(new EventsFailure('EVENT_NOT_AVAILABLE'));
    expect((await call('create_meeting', { ...draft(), confirm: true })).error).toBe(true);
    expect(rpc).toHaveBeenCalledWith('discard_draft', { p_event_id: id(1) });
  });
});
