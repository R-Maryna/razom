import { hiddenPage } from '@/lib/site';
import { PlaceholderPage } from '@/app/PlaceholderPage';
import { placeholders } from '@/app/placeholders';

export const metadata = hiddenPage('Політика приватності');

export default function Page() {
  return <PlaceholderPage title={placeholders.find((p) => p.path === '/privacy')!.title} />;
}
