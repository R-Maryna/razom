/** Уся логіка дат працює з календарем Europe/Kyiv, незалежно від часового поясу пристрою. */
export const TIME_ZONE = 'Europe/Kyiv';

export type When = 'all' | 'today' | 'tomorrow' | 'weekend' | 'week';

export const whenOptions: ReadonlyArray<{ id: When; name: string }> = [
  { id: 'all', name: 'Будь-коли' },
  { id: 'today', name: 'Сьогодні' },
  { id: 'tomorrow', name: 'Завтра' },
  { id: 'weekend', name: 'На вихідних' },
  { id: 'week', name: 'Наступні 7 днів' },
];

const partsFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** «2026-03-29T14:05» за київським годинником. */
export function kyivLocal(instant: Date): string {
  const p = Object.fromEntries(partsFormat.formatToParts(instant).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export const kyivDay = (instant: Date) => kyivLocal(instant).slice(0, 10);

/** Зсув календарної дати без годин, тому перехід на літній час не впливає. */
export function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function matchesWhen(startsAt: string, when: When, now: Date): boolean {
  if (when === 'all') return true;
  const day = kyivDay(new Date(startsAt));
  const today = kyivDay(now);
  if (when === 'today') return day === today;
  if (when === 'tomorrow') return day === addDays(today, 1);
  if (when === 'week') return day >= today && day <= addDays(today, 7);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 — неділя
  if (weekday === 0) return day === today;
  const saturday = addDays(today, 6 - weekday);
  return day === saturday || day === addDays(saturday, 1);
}

const shortFormat = new Intl.DateTimeFormat('uk-UA', {
  timeZone: TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const longFormat = new Intl.DateTimeFormat('uk-UA', {
  timeZone: TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const timeFormat = new Intl.DateTimeFormat('uk-UA', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});

/** Абсолютна дата й час; «Сьогодні»/«Завтра» додаються як підказка. */
export function formatStart(startsAt: string, now: Date, style: 'short' | 'long' = 'short') {
  const date = new Date(startsAt);
  const day = kyivDay(date);
  const today = kyivDay(now);
  const hint = day === today ? 'Сьогодні, ' : day === addDays(today, 1) ? 'Завтра, ' : '';
  const format = style === 'short' ? shortFormat : longFormat;
  return `${hint}${format.format(date)} · ${timeFormat.format(date)}`;
}

/** Київські дата й час → UTC. null для часу, якого не існує (перехід на літній). */
export function kyivToUtc(day: string, time: string): string | null {
  const wanted = `${day}T${time}`;
  const guess = new Date(`${wanted}:00Z`);
  if (Number.isNaN(guess.getTime())) return null;
  const offset = (instant: Date) => new Date(`${kyivLocal(instant)}:00Z`).getTime() - instant.getTime();
  const first = new Date(guess.getTime() - offset(guess));
  const result = new Date(guess.getTime() - offset(first));
  return kyivLocal(result) === wanted ? result.toISOString() : null;
}
