import { hiddenPage } from '@/lib/site';
import { PlaceholderPage } from '@/app/PlaceholderPage';
import { placeholders } from '@/app/placeholders';

export const metadata = hiddenPage('Умови користування');

export default function Page() {
  return <PlaceholderPage title={placeholders.find((p) => p.path === '/terms')!.title} />;
}
