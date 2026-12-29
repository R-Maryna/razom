'use client';

import '@/styles/global.css';
import '@/styles/components.css';
import { ErrorScreen } from '@/components/ui/ErrorScreen';

/** Останній рубіж: помилка в самій оболонці. */
export default function GlobalError() {
  return (
    <html lang="uk">
      <body>
        <ErrorScreen />
      </body>
    </html>
  );
}
