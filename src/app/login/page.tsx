import { hiddenPage } from '@/lib/site';
import { AuthPage } from '@/features/auth/AuthPage';

export const metadata = hiddenPage('Вхід');

export default function Page() {
  return <AuthPage mode="login" dialog={false} />;
}
