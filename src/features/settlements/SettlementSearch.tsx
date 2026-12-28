import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { plural } from '@/lib/plural';
import { useSettlementsApi } from './api';
import { Icon } from './icons';
import { describeSettlement, PILOT, typeNames, type Settlement } from './types';

export const DEBOUNCE_MS = 275;

export type SettlementContext = 'catalog' | 'profile' | 'event';

function useDebounced(value: string) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [value]);
  return debounced;
}

/** Поле пошуку зі списком і явним підтвердженням. Оболонку (вікно чи форму) задає SettlementAutocomplete. */
export function SettlementSearch({ value, context, label, inputRef, onConfirm, onCancel }: {
  value: Settlement | null;
  context: SettlementContext;
  label: string;
  inputRef?: Ref<HTMLInputElement>;
  onConfirm: (value: Settlement) => void;
  /** Немає — скасовувати нічого (ще не було підтвердженого вибору). */
  onCancel?: () => void;
}) {
  const api = useSettlementsApi();
  const id = useId();
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState(value?.is_active ? value : null);
  const [active, setActive] = useState(-1);
  const text = query.trim();
  const debounced = useDebounced(text);
  const searching = text.length >= 2;

  const popular = useQuery({ queryKey: ['settlements', 'popular'], queryFn: () => api.popular() });
  // Окремий ключ на кожен запит: запізніла відповідь не перекриє новішу, а застарілий запит скасовується.
  const found = useQuery({
    queryKey: ['settlements', 'search', debounced],
    queryFn: ({ signal }) => api.search(debounced, signal),
    enabled: debounced.length >= 2,
  });

  const source = searching ? found : popular;
  const loading = searching ? debounced !== text || found.isPending : popular.isPending;
  const failed = !loading && source.isError;
  const items = loading || failed ? [] : ((searching ? found.data?.items : popular.data) ?? []);
  const more = searching && !loading && found.data?.more;
  const activeIndex = active < items.length ? active : -1;
  const optionId = (index: number) => `${id}-option-${index}`;
  const twins = new Set(
    items.map((s) => describeSettlement(s) + s.name).filter((key, i, keys) => keys.indexOf(key) !== i),
  );

  const change = (next: string) => {
    setQuery(next);
    setActive(-1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && items.length) {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const next = activeIndex < 0 ? (step > 0 ? 0 : items.length - 1) : (activeIndex + step + items.length) % items.length;
      setActive(next);
      document.getElementById(optionId(next))?.scrollIntoView?.({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      // Enter обирає, але не підтверджує і не надсилає форму навколо.
      event.preventDefault();
      if (items[activeIndex]) setChosen(items[activeIndex]);
    } else if (event.key === 'Escape' && onCancel) {
      event.preventDefault();
      onCancel();
    }
  };

  const status = loading
    ? 'Шукаємо…'
    : failed
      ? 'Не вдалося завантажити список'
      : searching
        ? `Знайдено: ${more ? 'понад ' : ''}${items.length} ${plural(items.length, ['населений пункт', 'населені пункти', 'населених пунктів'])}`
        : '';

  let body: ReactNode = null;
  if (loading) {
    body = [1, 2, 3].map((n) => (
      <div key={n} className="place-skeleton" aria-hidden="true">
        <i />
        <span />
      </div>
    ));
  } else if (items.length) {
    body = items.map((item, index) => (
      // Клавіатуру обслуговує поле пошуку (aria-activedescendant), тому варіант не отримує фокус.
      // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
      <div
        key={item.id}
        id={optionId(index)}
        role="option"
        aria-selected={chosen?.id === item.id}
        className={index === activeIndex ? 'place-option highlight' : 'place-option'}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          setChosen(item);
          setActive(index);
        }}
      >
        <Icon name={item.type === 'city' ? 'city' : 'house'} />
        <span className="place-copy">
          <strong>{item.name}</strong>
          <small>{describeSettlement(item, twins.has(describeSettlement(item) + item.name))}</small>
        </span>
        <Icon name={chosen?.id === item.id ? 'check' : 'chevron'} />
      </div>
    ));
  }

  return (
    <>
      <div className="place-main">
        <label className="place-label" htmlFor={`${id}-input`}>
          {label}
        </label>
        <div className="place-search">
          <Icon name="search" />
          <input
            ref={inputRef}
            id={`${id}-input`}
            role="combobox"
            autoComplete="off"
            spellCheck={false}
            aria-autocomplete="list"
            aria-expanded={items.length > 0}
            aria-controls={`${id}-list`}
            aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
            aria-describedby={`${id}-hint`}
            placeholder="Введіть назву"
            maxLength={80}
            enterKeyHint="search"
            value={query}
            onChange={(e) => change(e.target.value)}
            onKeyDown={onKeyDown}
          />
          {query && (
            <button type="button" aria-label="Очистити пошук" onClick={() => change('')}>
              <Icon name="close" />
            </button>
          )}
        </div>
        <p className="place-hint" id={`${id}-hint`}>
          {more
            ? `Показано перші ${items.length}. Допишіть після коми область або район: «${text.split(',')[0]}, Волинська».`
            : searching
              ? ''
              : 'Введіть щонайменше 2 літери.'}
        </p>
        <p className="place-section" aria-hidden="true">
          {searching ? (loading ? 'Шукаємо…' : 'Результати пошуку') : 'Популярні міста'}
        </p>
        {/* Область із прокруткою має бути досяжною з клавіатури. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        <div className="place-results" role="group" aria-label="Список результатів" tabIndex={items.length ? 0 : -1}>
          <div id={`${id}-list`} role="listbox" aria-label="Населені пункти" aria-busy={loading}>
            {body}
          </div>
          {failed && (
            <div className="place-empty">
              <Icon name="info" />
              <strong>Не вдалося завантажити список</strong>
              <span>Перевірте інтернет і спробуйте ще раз.</span>
              <button type="button" className="btn outline" onClick={() => void source.refetch()}>
                Спробувати ще раз
              </button>
            </div>
          )}
          {searching && !loading && !failed && items.length === 0 && (
            <div className="place-empty">
              <Icon name="search" />
              <strong>Населений пункт не знайдено</strong>
              <span>Перевірте назву або введіть її частину.</span>
              <button type="button" className="btn outline" onClick={() => change('')}>
                Очистити пошук
              </button>
            </div>
          )}
        </div>
        {chosen && !chosen.is_launched && (
          <div className="place-banner" role="status">
            <strong>«Разом» ще не запущено тут.</strong>
            <p>
              {context === 'event'
                ? `Поки що створення зустрічей доступне тільки в населеному пункті ${PILOT.name}.`
                : 'Ви можете обрати цей населений пункт.'}
            </p>
          </div>
        )}
        <p className="visually-hidden" role="status">
          {status}
        </p>
      </div>
      <div className="place-footer">
        <p className="place-selected">
          {chosen ? (
            <>
              Обрано
              <strong>
                {chosen.name} · {typeNames[chosen.type].toLowerCase()}
              </strong>
            </>
          ) : (
            'Оберіть населений пункт'
          )}
        </p>
        {onCancel && context !== 'catalog' && (
          <button type="button" className="btn secondary" onClick={onCancel}>
            Скасувати
          </button>
        )}
        <button type="button" className="btn" disabled={!chosen} onClick={() => chosen && onConfirm(chosen)}>
          Підтвердити
        </button>
      </div>
    </>
  );
}
