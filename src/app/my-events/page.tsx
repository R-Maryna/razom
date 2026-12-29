import { hiddenPage } from '@/lib/site';
import { MyEventsPage } from '@/features/events/MyEventsPage';

export const metadata = hiddenPage('Мої зустрічі');

export default function Page() {
  return <MyEventsPage />;
}
