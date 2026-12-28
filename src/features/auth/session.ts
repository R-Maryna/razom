import { createContext, useContext } from 'react';
import type { Account, AuthApi, AuthUser, ProfileInput } from './authApi';

export interface Member {
  name: string;
  joinedIds: string[];
  organizedIds: string[];
}

/** incomplete — пошту підтверджено, але профілю чи чинної згоди ще немає. */
export type AuthStatus = 'loading' | 'guest' | 'incomplete' | 'member' | 'error';

export interface Auth {
  status: AuthStatus;
  user: AuthUser | null;
  account: Account | null;
  api: AuthApi;
  retry: () => void;
  saveProfile: (input: ProfileInput) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthProvider відсутній');
  return auth;
}

/** Лише учасник із завершеним профілем може створювати й приєднуватися. Сервер перевіряє це сам. */
export function useMember(): Member | null {
  const { status, account } = useAuth();
  if (status !== 'member' || !account?.name) return null;
  return { name: account.name, joinedIds: account.joinedIds, organizedIds: account.organizedIds };
}

/** Куди вести людину, якій для дії потрібен вхід або профіль. */
export function useEntryPath() {
  const { status } = useAuth();
  const page = status === 'incomplete' ? '/onboarding' : '/register';
  return (returnTo: string) => `${page}?returnTo=${encodeURIComponent(returnTo)}`;
}
