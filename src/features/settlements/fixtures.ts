// ЛИШЕ для тестів і перегляду без бази; справжній довідник — у таблиці settlements.
import { SEARCH_LIMIT, type SettlementsApi } from './api';
import { PILOT, type Settlement } from './types';

const make = (id: number, name: string, type: Settlement['type'], region: string | null, district: string | null): Settlement => ({
  id: `UA${String(id).padStart(17, '0')}`,
  name,
  type,
  region_name: region,
  district_name: district,
  community_name: null,
  is_active: true,
  is_launched: false,
});

export const fixtureSettlements: Settlement[] = [
  PILOT,
  make(1, 'Рівне', 'village', 'Волинська область', 'Ковельський район'),
  make(2, 'Рівне', 'village', 'Кіровоградська область', 'Новоукраїнський район'),
  make(3, 'Київ', 'city', null, null),
  make(4, 'Львів', 'city', 'Львівська область', 'Львівський район'),
  make(5, 'Луцьк', 'city', 'Волинська область', 'Луцький район'),
  make(6, 'Кам’янець-Подільський', 'city', 'Хмельницька область', 'Кам’янець-Подільський район'),
];

const normalize = (text: string) => text.toLocaleLowerCase('uk').replace(/[’ʼ]/g, "'").trim();
const find = (id: string) => fixtureSettlements.find((s) => s.id === id) ?? null;

export const fixtureSettlementsApi: SettlementsApi = {
  search: (query) => {
    const items = fixtureSettlements.filter((s) => normalize(s.name).includes(normalize(query)));
    return Promise.resolve({ items: items.slice(0, SEARCH_LIMIT), more: items.length > SEARCH_LIMIT });
  },
  popular: () => Promise.resolve(fixtureSettlements.filter((s) => s.type === 'city' && !s.name.startsWith('Кам'))),
  byId: (id) => Promise.resolve(find(id)),
};
