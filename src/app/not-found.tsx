import { hiddenPage } from '@/lib/site';
import { NotFoundPage } from './NotFoundPage';

export const metadata = hiddenPage('Сторінку не знайдено');

export default function NotFound() {
  return <NotFoundPage />;
}
