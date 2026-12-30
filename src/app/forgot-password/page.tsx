import { hiddenPage } from '@/lib/site';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';

export const metadata = hiddenPage('Відновлення пароля');

export default function Page() {
  return <ForgotPasswordPage dialog={false} />;
}
