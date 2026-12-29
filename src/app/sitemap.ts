import type { MetadataRoute } from 'next';
import { listPublicUpcoming } from '@/features/events/server';
import { indexingAllowed, siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

/** Головна та майбутні опубліковані зустрічі в запущених населених пунктах. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!indexingAllowed()) return [];
  const events = await listPublicUpcoming();
  return ['/', ...events.filter((e) => e.settlement.is_launched && e.settlement.is_active).map((e) => `/events/${e.id}`)].map(
    (path) => ({ url: new URL(path, siteUrl()).href }),
  );
}
