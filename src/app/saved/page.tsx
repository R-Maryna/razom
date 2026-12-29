import { hiddenPage } from '@/lib/site';
import { SavedPage } from '@/features/events/SavedPage';

export const metadata = hiddenPage('Збережені зустрічі');

export default function Page() {
  return <SavedPage />;
}
