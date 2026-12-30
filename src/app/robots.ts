import type { MetadataRoute } from 'next';
import { indexingAllowed, siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

/**
 * Коли індексацію вимкнено, обхід не забороняємо: інакше пошуковик не побачить noindex.
 * robots.txt не захищає доступ — це роблять RLS і вхід.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', ...(indexingAllowed() ? { disallow: '/auth/' } : {}) },
    ...(indexingAllowed() ? { sitemap: new URL('/sitemap.xml', siteUrl()).href } : {}),
  };
}
