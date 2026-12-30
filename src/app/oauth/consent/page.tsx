import { ConsentPage } from '@/features/connections/ConsentPage';
import { hiddenPage } from '@/lib/site';

export const metadata = hiddenPage('Підключення застосунку');

export default function Page() {
  return <ConsentPage />;
}
