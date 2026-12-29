import { hiddenPage } from '@/lib/site';
import { AuthPage } from '@/features/auth/AuthPage';

export const metadata = hiddenPage('Реєстрація');

export default function Page() {
  return <AuthPage mode="register" dialog={false} />;
}
