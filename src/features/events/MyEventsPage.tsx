'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AuthGate } from '@/features/auth/AuthGate';
import { useMember, type Member } from '@/features/auth/session';
import { usePageSearchParams } from '@/lib/navigation';
import { supabase } from '@/lib/supabase/client';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/ui/states';
import { EventCard } from './EventCard';
import { useEventsByIds } from './eventsContext';
import type { EventSummary } from './types';

/** Лише для перегляду дизайну в dev: це не вхід і нічого не записує. */
const preview: Member = { name: 'Демо', joinedIds: ['demo-1', 'demo-cancelled'], organizedIds: ['demo-3'] };

export function MyEventsPage() {
  const member = useMember();
  const params = usePageSearchParams();
  const previewing = process.env.NODE_ENV !== 'production' && !supabase && params.has('preview');
  const viewer = member ?? (previewing ? preview : null);

  return (
    <>
      <title>Мої зустрічі — Разом</title>
      <h1>Мої зустрічі</h1>
      {process.env.NODE_ENV !== 'production' && previewing && !member && <p className="notice">Демоперегляд екрана: ви не увійшли, дані вигадані.</p>}
      {viewer ? <MyEvents member={viewer} /> : <AuthGate reason="Увійдіть, щоб переглянути свої зустрічі." returnTo="/my-events" />}
    </>
  );
}

const roles = [
  { id: 'joined', name: 'Я беру участь' },
  { id: 'organized', name: 'Я організовую' },
] as const;
const periods = [
  { id: 'upcoming', name: 'Майбутні' },
  { id: 'past', name: 'Минулі' },
  { id: 'cancelled', name: 'Скасовані' },
] as const;

function inPeriod(event: EventSummary, period: (typeof periods)[number]['id'], now: Date) {
  if (event.status === 'cancelled') return period === 'cancelled';
  return period === (new Date(event.startsAt) > now ? 'upcoming' : 'past');
}

function MyEvents({ member }: { member: Member }) {
  const [role, setRole] = useState<(typeof roles)[number]['id']>('joined');
  const [period, setPeriod] = useState<(typeof periods)[number]['id']>('upcoming');
  const events = useEventsByIds(role === 'joined' ? member.joinedIds : member.organizedIds);
  const shown = events.data?.filter((e) => inPeriod(e, period, new Date())) ?? [];

  return (
    <>
      <div className="segmented" role="group" aria-label="Моя роль">
        {roles.map((r) => (
          <button key={r.id} type="button" aria-pressed={role === r.id} onClick={() => setRole(r.id)}>
            {r.name}
          </button>
        ))}
      </div>
      <div className="quick" role="group" aria-label="Коли відбувається">
        {periods.map((p) => (
          <button key={p.id} type="button" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
            {p.name}
          </button>
        ))}
      </div>
      {events.isPending ? (
        <LoadingCards />
      ) : events.isError ? (
        <ErrorBanner onRetry={() => void events.refetch()} />
      ) : shown.length === 0 ? (
        <EmptyState title="Тут поки порожньо" text="Перегляньте зустрічі та оберіть цікаву.">
          <Link className="btn" href="/">
            Переглянути зустрічі
          </Link>
        </EmptyState>
      ) : (
        <div className="cards">
          <h2 className="visually-hidden">Список зустрічей</h2>
          {shown.map((event) => (
            <EventCard key={event.id} event={event} showCity />
          ))}
        </div>
      )}
    </>
  );
}
