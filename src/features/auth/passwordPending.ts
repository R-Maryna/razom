import { useSyncExternalStore } from 'react';
import { noSubscribe } from '@/lib/storage';
import { PASSWORD_PENDING_COOKIE } from './recovery';

export function usePasswordPending(userId: string | undefined): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => Boolean(userId) && document.cookie.split('; ').includes(`${PASSWORD_PENDING_COOKIE}=${userId}`),
    () => false,
  );
}

export function clearPasswordPending() {
  document.cookie = `${PASSWORD_PENDING_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}
