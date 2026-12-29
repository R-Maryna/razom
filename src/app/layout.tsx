import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@/styles/global.css';
import '@/styles/components.css';
import '@/styles/settlements.css';
import '@/styles/responsive.css';
import { Providers } from './providers';

// Жодна сторінка не кешується: далі тут зʼявиться сесія в cookies.
export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  return {
    description: 'Життя цікавіше разом. Знайди компанію для того, що любиш. У твоєму місті.',
    icons: { icon: 'data:,' },
    // Індексація лише за явним дозволом: локальні та пробні версії в пошук не потрапляють.
    robots: process.env.APP_ALLOW_INDEXING === 'true' ? undefined : { index: false, follow: false },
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
