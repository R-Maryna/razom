import type { SupabaseClient } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { Database } from '@/types/database.generated';
import type { Settlement } from './types';

/** Стільки результатів показуємо; один зайвий запитуємо, щоб знати, чи є ще. */
export const SEARCH_LIMIT = 15;
export const SETTLEMENT_COLUMNS = 'id, name, type, region_name, district_name, community_name, is_active, is_launched, is_occupied';

export interface SettlementsApi {
  search: (query: string, signal?: AbortSignal) => Promise<{ items: Settlement[]; more: boolean }>;
  popular: () => Promise<Settlement[]>;
  byId: (id: string) => Promise<Settlement | null>;
}

type Row = Omit<Database['public']['Tables']['settlements']['Row'], 'search_name' | 'popular_rank'>;

/** Лише поля контракту; тип у базі — text із обмеженням check. */
export const toSettlement = (row: Row): Settlement => ({
  id: row.id,
  name: row.name,
  type: row.type as Settlement['type'],
  region_name: row.region_name,
  district_name: row.district_name,
  community_name: row.community_name,
  // Для інтерфейсу окупований так само недоступний для вибору, як і нечинний.
  is_active: row.is_active && !row.is_occupied,
  is_launched: row.is_launched,
});

export function createSupabaseSettlementsApi(client: SupabaseClient<Database>): SettlementsApi {
  const check = <T>(result: { data: T; error: unknown }) => {
    if (result.error) throw new Error('SETTLEMENTS_UNAVAILABLE');
    return result.data;
  };
  return {
    async search(query, signal) {
      const request = client.rpc('search_settlements', { p_query: query, p_limit: SEARCH_LIMIT + 1 });
      const rows = check(await (signal ? request.abortSignal(signal) : request)) ?? [];
      return { items: rows.slice(0, SEARCH_LIMIT).map(toSettlement), more: rows.length > SEARCH_LIMIT };
    },
    async popular() {
      const request = client
        .from('settlements')
        .select(SETTLEMENT_COLUMNS)
        .not('popular_rank', 'is', null)
        .eq('is_active', true)
        .eq('is_occupied', false)
        .order('popular_rank');
      return (check(await request) ?? []).map(toSettlement);
    },
    async byId(id) {
      const row = check(await client.from('settlements').select(SETTLEMENT_COLUMNS).eq('id', id).maybeSingle());
      return row ? toSettlement(row) : null;
    },
  };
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
