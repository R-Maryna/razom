import { describe, expect, it } from 'vitest';
import { createEventSchema } from '@/features/events/createSchema';
import { addDays, formatStart, kyivDay, kyivLocal, matchesWhen } from './dates';
import { assertSupportedImage, MAX_SOURCE_BYTES, sniffImageType } from './image';
import { plural } from './plural';
import { safeReturnTo } from './returnTo';

describe('дати за Києвом', () => {
  it('рахує добу за київською північчю, а не за UTC', () => {
    expect(kyivDay(new Date('2026-12-28T22:30:00Z'))).toBe('2026-12-29');
    expect(kyivDay(new Date('2026-07-10T20:59:00Z'))).toBe('2026-07-10');
  });

  it('враховує перехід на літній час', () => {
    expect(kyivLocal(new Date('2026-03-29T00:59:00Z'))).toBe('2026-03-29T02:59');
    expect(kyivLocal(new Date('2026-03-29T01:00:00Z'))).toBe('2026-03-29T04:00');
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
  });

  it.each([
    // [зараз, зустріч, фільтр, очікування]
    ['2026-12-28T10:00:00Z', '2026-12-29T10:00:00Z', 'tomorrow', true],
    ['2026-12-28T10:00:00Z', '2027-01-02T10:00:00Z', 'weekend', true],
    ['2026-12-28T10:00:00Z', '2027-01-04T10:00:00Z', 'weekend', false],
    ['2027-01-03T08:00:00Z', '2027-01-03T16:00:00Z', 'weekend', true],
    ['2027-01-03T08:00:00Z', '2027-01-09T10:00:00Z', 'weekend', false],
    ['2026-12-28T10:00:00Z', '2027-01-04T10:00:00Z', 'week', true],
    ['2026-12-28T10:00:00Z', '2027-01-05T10:00:00Z', 'week', false],
  ] as const)('%s / %s / %s → %s', (now, start, when, expected) => {
    expect(matchesWhen(start, when, new Date(now))).toBe(expected);
  });

  it('форматує українською з абсолютним часом', () => {
    expect(formatStart('2026-12-29T09:00:00Z', new Date('2026-12-28T10:00:00Z'))).toMatch(/^Завтра, .*29 груд.* · 11:00$/);
  });
});

it.each([[1, 'подія'], [2, 'події'], [5, 'подій'], [11, 'подій'], [21, 'подія'], [24, 'події']])('%i %s', (n, word) => {
  expect(plural(n, ['подія', 'події', 'подій'])).toBe(word);
});

it('returnTo приймає лише відомі внутрішні маршрути', () => {
  expect(safeReturnTo('/events/demo-1')).toBe('/events/demo-1');
  for (const bad of [null, 'https://evil.example', '//evil.example', '/\\evil', 'javascript:alert(1)', '/events/../x']) {
    expect(safeReturnTo(bad)).toBe('/');
  }
});

describe('перевірка фото', () => {
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

  it('визначає тип за вмістом', async () => {
    expect(sniffImageType(new Uint8Array(png))).toBe('png');
    await expect(assertSupportedImage(new File(['<svg/>'], 'fake.jpg', { type: 'image/jpeg' }))).rejects.toThrow(/JPEG, PNG або WebP/);
  });

  it('відхиляє понад 8 МБ', async () => {
    const big = new File([new Uint8Array(MAX_SOURCE_BYTES + 1)], 'big.jpg', { type: 'image/jpeg' });
    await expect(assertSupportedImage(big)).rejects.toThrow(/8 МБ/);
  });
});

it('форма створення не приймає минулу дату й зайві місця', () => {
  const result = createEventSchema.safeParse({
    title: 'Шахи', categoryId: 'games', cityId: 'rivne', date: '2020-01-01', time: '10:00',
    place: 'Бібліотека', description: 'Граємо в шахи разом.', accessibilityNote: '', capacity: '51',
  });
  expect(result.success).toBe(false);
  expect(result.error?.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(['capacity']));
  const past = createEventSchema.safeParse({
    title: 'Шахи', categoryId: 'games', cityId: 'rivne', date: '2020-01-01', time: '10:00',
    place: 'Бібліотека', description: 'Граємо в шахи разом.', accessibilityNote: '', capacity: '8',
  });
  expect(past.error?.issues.map((i) => i.path[0])).toEqual(['date']);
});
