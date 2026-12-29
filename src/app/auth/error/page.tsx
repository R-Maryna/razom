import { hiddenPage } from '@/lib/site';
import { AuthErrorPage } from '@/features/auth/AuthErrorPage';

export const metadata = hiddenPage('Завершення входу');

export default function Page() {
  return <AuthErrorPage />;
}
