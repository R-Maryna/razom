import { hiddenPage } from '@/lib/site';
import { CreateEventPage } from '@/features/events/CreateEventPage';

export const metadata = hiddenPage('Створити зустріч');

export default function Page() {
  return <CreateEventPage dialog={false} />;
}
