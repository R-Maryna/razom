'use client';

import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import heroImage from '@/assets/hero.webp';
import { EmptyState, ErrorBanner, LoadingCards } from '@/components/ui/states';
import { whenOptions, type When } from '@/lib/dates';
import { useSettlementsApi } from '@/features/settlements/api';
import { SettlementAutocomplete } from '@/features/settlements/SettlementAutocomplete';
import { PILOT, type Settlement } from '@/features/settlements/types';
import { usePageSearchParams } from '@/lib/navigation';
import { plural } from '@/lib/plural';
import { categories, findCategory } from './catalog';
import { CreateEventLink } from './CreateEventLink';
import { EventCard } from './EventCard';
import { useBlocked, useUpcomingEvents } from './eventsContext';
import { settlementKey } from './keys';
import { defaultFilters, filterEvents, readFilters, writeFilters, type Filters } from './filters';

export const PAGE_SIZE = 12;

export function CatalogPage() {
  const params = usePageSearchParams();
  const filters = readFilters(params);
  const router = useRouter();
  const events = useUpcomingEvents();
  const update = (patch: Partial<Filters>) => {
    const query = writeFilters({ ...filters, ...patch }).toString();
    // Саме router.push: після history.pushState вікна над фільтром перезавантажували б сторінку.
    router.push(query ? `/?${query}` : '/', { scroll: false });
  };
  const settlement = useSelectedSettlement(filters.place);
  const select = (next: Settlement) => update({ place: next.id });

  return (
    <div className="side-layout">
      <aside className="side">
        <h2 id="side-categories">Що цікавить?</h2>
        <Categories className="category-tiles" selected={filters.category} onSelect={(category) => update({ category })} />
        <div className="side-note">
          <h2>Мої зустрічі</h2>
          <p>Зустрічі, на які ви записалися.</p>
          <Link className="btn" href="/my-events">
            Відкрити
          </Link>
        </div>
      </aside>
      <div>
        <section className="hero">
          <div className="hero-copy">
            <SettlementAutocomplete variant="dialog" trigger="badge" context="catalog" value={settlement} onChange={select} />
            <h1>Життя цікавіше разом.</h1>
            <p>Знайди компанію для того, що любиш. У твоєму місті.</p>
            <CreateEventLink className="btn yellow" />
          </div>
          <Image
            className="hero-photo"
            src={heroImage}
            alt="Люди різного віку спілкуються за кавою"
            sizes="(max-width: 740px) 100vw, 46vw"
            preload
          />
        </section>
        <SearchForm filters={filters} settlement={settlement} onChange={update} />
        <Categories
          className="category-grid mobile-cats"
          selected={filters.category}
          onSelect={(category) => update({ category })}
        />
        <Results
          filters={filters}
          settlement={settlement}
          events={events}
          onReset={() => update({ ...defaultFilters, place: filters.place })}
          onPilot={() => update({ place: PILOT.id })}
        />
      </div>
    </div>
  );
}

/** Типове місто відоме одразу; інше читаємо з довідника. Невідомий код замінюємо типовим. */
function useSelectedSettlement(id: string): Settlement | null {
  const api = useSettlementsApi();
  const chosen = useQuery({ queryKey: settlementKey(id), queryFn: () => api.byId(id), enabled: id !== PILOT.id });
  if (id === PILOT.id) return PILOT;
  return chosen.isPending ? null : chosen.data?.is_active ? chosen.data : PILOT;
}

function Categories({ className, selected, onSelect }: { className: string; selected: string; onSelect: (id: string) => void }) {
  return (
    <div className={className} role="group" aria-label="Категорії зустрічей">
      {[{ id: '', name: 'Усі', icon: '✳' }, ...categories].map((category) => (
        <button
          key={category.id}
          type="button"
          className="cat"
          aria-pressed={selected === category.id}
          onClick={() => onSelect(category.id)}
        >
          <span className="emoji" aria-hidden="true">
            {category.icon}
          </span>
          {category.name}
        </button>
      ))}
    </div>
  );
}

function SearchForm({ filters, settlement, onChange }: {
  filters: Filters;
  settlement: Settlement | null;
  onChange: (patch: Partial<Filters>) => void;
}) {
  const [q, setQ] = useState(filters.q);
  const [applied, setApplied] = useState(filters.q);
  // Поле оновлюється, коли запит змінюється ззовні («Скинути», «Назад»), без втрати фокуса.
  if (applied !== filters.q) {
    setApplied(filters.q);
    setQ(filters.q);
  }
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onChange({ q: q.trim() });
    document.getElementById('results')?.scrollIntoView?.({ block: 'start' });
  };

  return (
    <>
      <form className="filters" role="search" aria-label="Пошук зустрічей" onSubmit={submit}>
        <label className="field">
          Що шукаєте?
          <input type="search" value={q} maxLength={100} placeholder="Наприклад, шахи" onChange={(e) => setQ(e.target.value)} />
        </label>
        <SettlementAutocomplete
          variant="dialog"
          context="catalog"
          value={settlement}
          onChange={(next) => onChange({ q: q.trim(), place: next.id })}
        />
        <label className="field">
          Коли
          <select value={filters.when} onChange={(e) => onChange({ q: q.trim(), when: e.target.value as When })}>
            {whenOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn">
          Знайти
        </button>
      </form>
      <div className="quick" role="group" aria-label="Швидкий вибір дати">
        {whenOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={filters.when === option.id}
            onClick={() => onChange({ q: q.trim(), when: option.id })}
          >
            {option.name}
          </button>
        ))}
      </div>
    </>
  );
}

function Results({
  filters,
  settlement,
  events,
  onReset,
  onPilot,
}: {
  filters: Filters;
  settlement: Settlement | null;
  events: ReturnType<typeof useUpcomingEvents>;
  onReset: () => void;
  onPilot: () => void;
}) {
  // «Показати ще» діє лише для поточного набору фільтрів.
  const key = writeFilters(filters).toString();
  const [page, setPage] = useState({ key, limit: PAGE_SIZE });
  const limit = page.key === key ? page.limit : PAGE_SIZE;
  const blocked = useBlocked();
  const hidden = new Set(blocked.data?.map((p) => p.id));
  // Особистий фільтр: самі зустрічі лишаються публічними, а запис на них забороняє сервер.
  const found = events.data ? filterEvents(events.data, filters, new Date()).filter((e) => !hidden.has(e.ownerId)) : [];
  const active = Boolean(filters.q || filters.category || filters.when !== 'all');
  const summary = [
    findCategory(filters.category)?.name,
    filters.q && `«${filters.q}»`,
    filters.when !== 'all' && whenOptions.find((o) => o.id === filters.when)?.name,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section aria-labelledby="results">
      <div className="results-head">
        <div>
          <h2 id="results">Зустрічі · {settlement?.name ?? '…'}</h2>
          {active && <p className="filters-summary">{summary}</p>}
        </div>
        <div className="result-end">
          <span className="count" aria-live="polite">
            {events.data && `${found.length} ${plural(found.length, ['подія', 'події', 'подій'])}`}
          </span>
          {active && (
            <button type="button" className="clear" onClick={onReset}>
              Скинути фільтри
            </button>
          )}
        </div>
      </div>
      {settlement && !settlement.is_launched ? (
        <EmptyState title="«Разом» ще не запущено тут" text={`Поки що зустрічі є тільки в населеному пункті ${PILOT.name}.`}>
          <button type="button" className="btn" onClick={onPilot}>
            Показати зустрічі: {PILOT.name}
          </button>
        </EmptyState>
      ) : events.isPending || !settlement ? (
        <LoadingCards />
      ) : events.isError ? (
        <ErrorBanner onRetry={() => void events.refetch()} />
      ) : found.length === 0 ? (
        <EmptyState title="Зустрічей за цими умовами немає" text="Спробуйте інші фільтри або створіть власну зустріч.">
          {active ? (
            <button type="button" className="btn" onClick={onReset}>
              Скинути фільтри
            </button>
          ) : (
            <CreateEventLink className="btn" />
          )}
        </EmptyState>
      ) : (
        <>
          <div className="cards">
            {found.slice(0, limit).map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
          {found.length > limit && (
            <p className="more">
              <button type="button" className="btn outline" onClick={() => setPage({ key, limit: limit + PAGE_SIZE })}>
                Показати ще
              </button>
            </p>
          )}
        </>
      )}
    </section>
  );
}
