import { createContext, useContext } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { Settlement } from './types';

import { createSupabaseSettlementsApi } from './supabaseSettlementsApi';

export { createSupabaseSettlementsApi, SEARCH_LIMIT, SETTLEMENT_COLUMNS, toSettlement } from './supabaseSettlementsApi';

export interface SettlementsApi {
  search: (query: string, signal?: AbortSignal) => Promise<{ items: Settlement[]; more: boolean }>;
  popular: () => Promise<Settlement[]>;
  byId: (id: string) => Promise<Settlement | null>;
}

/** Без бази в dev/test показуємо fixtures; у production-збірці вилучає цю гілку разом з імпортом. */
async function loadFixtures(): Promise<SettlementsApi> {
  if (process.env.NODE_ENV !== 'production') {
    const { fixtureSettlementsApi } = await import('./fixtures');
    return fixtureSettlementsApi;
  }
  throw new Error('SETTLEMENTS_API_NOT_CONFIGURED');
}

export const defaultSettlementsApi: SettlementsApi = supabase
  ? createSupabaseSettlementsApi(supabase)
  : {
      search: async (query) => (await loadFixtures()).search(query),
      popular: async () => (await loadFixtures()).popular(),
      byId: async (id) => (await loadFixtures()).byId(id),
    };

export const SettlementsApiContext = createContext<SettlementsApi>(defaultSettlementsApi);
export const useSettlementsApi = () => useContext(SettlementsApiContext);
