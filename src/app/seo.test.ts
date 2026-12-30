// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { eventMetadata } from '@/features/events/metadata';
import { listPublicUpcoming } from '@/features/events/server';
import type { EventSummary } from '@/features/events/types';
import { PILOT } from '@/features/settlements/types';
import robots from './robots';
import sitemap from './sitemap';

vi.mock('@/features/events/server', () => ({ listPublicUpcoming: vi.fn() }));
afterEach(() => vi.unstubAllEnvs());

const event: EventSummary = {
  id: 'e1', ownerId: 'o', title: 'Шахи', description: 'Граємо.\n'.repeat(60), categoryId: 'games', settlement: PILOT, place: 'Бібліотека',
  startsAt: '2030-01-01T10:00:00Z', capacity: 8, participantCount: 1, organizerName: 'Анна', accessibilityNote: null,
  coverFile: null, coverPath: null, status: 'published',
};

describe('metadata зустрічі', () => {
  it('майбутня опублікована: назва з містом, короткий опис, canonical, картинка', () => {
    const meta = eventMetadata(event);
    expect(meta.title).toBe('Шахи, Рівне — Разом');
    expect(meta.description!.length).toBeLessThanOrEqual(160);
    expect(meta.alternates?.canonical).toBe('/events/e1');
    expect(meta.openGraph?.images).toHaveLength(1);
    expect(meta.robots).toBeUndefined();
  });

  it.each([{ status: 'cancelled' as const }, { startsAt: '2020-01-01T10:00:00Z' }])('скасована чи минула — noindex: %o', (patch) => {
    expect(eventMetadata({ ...event, ...patch }).robots).toEqual({ index: false, follow: false });
  });

  it('невидима гостю зустріч нічого не розкриває', () => {
    expect(eventMetadata(null)).toEqual({ title: 'Зустріч — Разом', robots: { index: false, follow: false } });
  });
});

describe('sitemap і robots', () => {
  it('без дозволу на індексацію sitemap порожній і не оголошується', async () => {
    expect(await sitemap()).toEqual([]);
    expect(robots().sitemap).toBeUndefined();
    expect(listPublicUpcoming).not.toHaveBeenCalled();
  });

  it('з дозволом: головна та зустрічі лише запущених населених пунктів, адреси з конфігурації', async () => {
    vi.stubEnv('APP_ALLOW_INDEXING', 'true');
    vi.stubEnv('APP_SITE_URL', 'https://join.in.ua');
    vi.mocked(listPublicUpcoming).mockResolvedValue([event, { ...event, id: 'e2', settlement: { ...PILOT, is_launched: false } }]);
    expect((await sitemap()).map((e) => e.url)).toEqual(['https://join.in.ua/', 'https://join.in.ua/events/e1']);
    expect(robots().sitemap).toBe('https://join.in.ua/sitemap.xml');
  });
});
