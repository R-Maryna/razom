import { cookies } from 'next/headers';
import { hiddenPage } from '@/lib/site';
import { RECOVERY_COOKIE } from '@/features/auth/recovery';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';

export const metadata = hiddenPage('Новий пароль');

export default async function Page() {
  return <ResetPasswordPage recoveryFor={(await cookies()).get(RECOVERY_COOKIE)?.value ?? null} />;
}
