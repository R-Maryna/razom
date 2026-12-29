import 'server-only';
import { QueryClient } from '@tanstack/react-query';
import { cache } from 'react';
import { createSupabaseSettlementsApi } from '@/features/settlements/supabaseSettlementsApi';
import { isSettlementId, PILOT } from '@/features/settlements/types';
import { createPublicClient } from '@/lib/supabase/public';
import { eventKeys, settlementKey } from './keys';
import { createSupabaseEventsApi } from './supabaseEventsApi';

/** Нічого не кешується між запитами: cache() лише не читає двічі в межах одного. */
const listUpcoming = cache(async () => {
  const client = createPublicClient();
  return client ? createSupabaseEventsApi(client).listUpcoming() : [];
});

/** null — гостю такої зустрічі не видно; undefined — базу не підключено або вона не відповіла. */
export const getPublicEvent = cache(async (id: string) => {
  const client = createPublicClient();
  if (!client) return undefined;
  try {
    return await createSupabaseEventsApi(client).getById(id);
  } catch {
    return undefined;
  }
});

export { listUpcoming as listPublicUpcoming };

/** Дані каталогу для першого HTML. Помилка тут не ламає сторінку: браузер спробує сам. */
export async function catalogData(place: string | undefined) {
  const queries = new QueryClient();
  const client = createPublicClient();
  if (!client) return queries;
  await Promise.all([
    queries.prefetchQuery({ queryKey: eventKeys.upcoming, queryFn: listUpcoming }),
    place && place !== PILOT.id && isSettlementId(place)
      ? queries.prefetchQuery({ queryKey: settlementKey(place), queryFn: () => createSupabaseSettlementsApi(client).byId(place) })
      : null,
  ]);
  return queries;
}
