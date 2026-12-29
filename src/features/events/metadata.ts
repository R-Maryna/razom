import type { Metadata } from 'next';
import heroImage from '@/assets/hero.webp';
import { pageTitle } from '@/lib/site';
import type { EventSummary } from './types';

const DESCRIPTION_LIMIT = 160;

/** Лише публічні поля. Чернетка чи невідома зустріч нічого про себе не розкриває. */
export function eventMetadata(event: EventSummary | null | undefined, now = new Date()): Metadata {
  if (!event) return { title: pageTitle('Зустріч'), robots: { index: false, follow: false } };
  const title = pageTitle(`${event.title}, ${event.settlement.name}`);
  const text = event.description.replace(/\s+/g, ' ').trim();
  const description = text.length > DESCRIPTION_LIMIT ? `${text.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…` : text;
  const url = `/events/${event.id}`;
  const upcoming = event.status === 'published' && new Date(event.startsAt) > now;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'Разом', locale: 'uk_UA', url, title, description, images: [event.coverPath ?? heroImage.src] },
    // Скасовані й минулі зустрічі доступні за посиланням, але не в пошуку.
    ...(upcoming ? {} : { robots: { index: false, follow: false } }),
  };
}
