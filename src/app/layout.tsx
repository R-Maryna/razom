import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import heroImage from '@/assets/hero.webp';
import { indexingAllowed, SITE_DESCRIPTION, SITE_TITLE, siteUrl } from '@/lib/site';
import '@/styles/global.css';
import '@/styles/components.css';
import '@/styles/settlements.css';
import '@/styles/responsive.css';
import { Providers } from './providers';

// Жодна сторінка не кешується: сесія в cookies, а дані живі.
export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  return {
    metadataBase: siteUrl(),
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    icons: { icon: 'data:,' },
    openGraph: { type: 'website', siteName: 'Разом', locale: 'uk_UA', images: [heroImage.src] },
    robots: indexingAllowed() ? undefined : { index: false, follow: false },
  };
}

export const viewport: Viewport = { themeColor: '#007f7a' };

export default function RootLayout({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <html lang="uk">
      <body>
        <Providers modal={modal}>{children}</Providers>
      </body>
    </html>
  );
}
