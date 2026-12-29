import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { AuthApi } from './authApi';
import { AuthContext, type AuthStatus } from './session';
import { createSupabaseAuthApi, unavailableAuthApi } from './supabaseAuthApi';

const defaultApi = supabase ? createSupabaseAuthApi(supabase) : unavailableAuthApi;

export function AuthProvider({ children, api = defaultApi }: { children: ReactNode; api?: AuthApi }) {
  const [user, setUser] = useState(api.initialUser);
  const queryClient = useQueryClient();

  useEffect(() => api.onUserChange(setUser), [api]);

  const account = useQuery({
    queryKey: ['account', user?.id],
    queryFn: () => api.loadAccount(user!.id),
    enabled: Boolean(user),
  });

  const status: AuthStatus =
    user === undefined ? 'loading'
    : user === null ? 'guest'
    : account.data ? (account.data.complete ? 'member' : 'incomplete')
    : account.isError ? 'error'
    : 'loading';

  return (
    <AuthContext.Provider
      value={{
        status,
        user: user ?? null,
        account: user ? (account.data ?? null) : null,
        api,
        retry: () => void account.refetch(),
        async saveProfile(input) {
          await api.saveProfile(input);
          await queryClient.invalidateQueries({ queryKey: ['account'] });
        },
        async signOut() {
          await api.signOut();
          setUser(null);
          // Приватні дані попередньої сесії не лишаються в кеші.
          for (const key of ['account', 'bookmarks', 'blocked', 'events']) queryClient.removeQueries({ queryKey: [key] });
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
