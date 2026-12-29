import type { Metadata } from 'next';

export const SITE_TITLE = 'Разом — зустрічі у вашому місті';
export const SITE_DESCRIPTION = 'Життя цікавіше разом. Знайди компанію для того, що любиш. У твоєму місті.';

/** Адреса сайту для canonical і sitemap — лише з конфігурації, не із заголовків запиту. */
export function siteUrl(): URL {
  const url = new URL(process.env.APP_SITE_URL || 'http://localhost:3000');
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('APP_SITE_URL має бути http(s) URL');
  return url;
}

/** Індексація лише за явним дозволом: локальні та пробні версії в пошук не потрапляють. */
export const indexingAllowed = () => process.env.APP_ALLOW_INDEXING === 'true';

export const pageTitle = (title: string) => `${title} — Разом`;

/** Особисті, службові та ще не готові сторінки. */
export const hiddenPage = (title: string): Metadata => ({ title: pageTitle(title), robots: { index: false, follow: false } });
