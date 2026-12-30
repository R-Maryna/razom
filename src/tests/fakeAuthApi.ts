import { vi } from 'vitest';
import { AuthFailure, type Account, type AuthApi, type AuthUser } from '@/features/auth/authApi';
import type { Member } from '@/features/auth/session';
import { fixtureSettlements } from '@/features/settlements/fixtures';
import { PILOT } from '@/features/settlements/types';

export const testUser: AuthUser = { id: 'u1', email: 'olia@example.test', hasPassword: true };
export const policy = { terms: 'v1-draft', privacy: 'v1-draft' };
export const PASSWORD = 'correct-horse';

export const account = (patch: Partial<Account> = {}): Account => ({
  name: null, settlement: null, complete: false, policy, joinedIds: [], organizedIds: [], ...patch,
});

/** Імітація сервера входу для UI-тестів. Справжній потік перевіряє e2e-auth. */
export function fakeAuthApi({ member = null, signedIn = Boolean(member), stored = account() }: { member?: Member | null; signedIn?: boolean; stored?: Account } = {}) {
  let current = member ? account({ ...member, settlement: PILOT, complete: true }) : stored;
  let listener: (user: AuthUser | null) => void = () => {};
  return {
    initialUser: signedIn ? testUser : null,
    onUserChange: (next) => {
      listener = next;
      return () => {};
    },
    signUp: vi.fn<AuthApi['signUp']>(() => Promise.resolve('sent')),
    signIn: vi.fn<AuthApi['signIn']>((_email, password) => {
      if (password !== PASSWORD) return Promise.reject(new AuthFailure('credentials'));
      listener(testUser);
      return Promise.resolve(testUser);
    }),
    resendConfirmation: vi.fn<AuthApi['resendConfirmation']>(() => Promise.resolve()),
    requestPasswordReset: vi.fn<AuthApi['requestPasswordReset']>(() => Promise.resolve()),
    updatePassword: vi.fn<AuthApi['updatePassword']>(() => Promise.resolve()),
    signInWithGoogle: vi.fn<AuthApi['signInWithGoogle']>(() => Promise.resolve()),
    signOut: vi.fn<AuthApi['signOut']>(() => Promise.resolve()),
    deleteAccount: vi.fn<AuthApi['deleteAccount']>(() => Promise.resolve()),
    loadPolicy: () => Promise.resolve(policy),
    loadAccount: () => Promise.resolve(current),
    saveProfile: vi.fn<AuthApi['saveProfile']>((input) => {
      const settlement = fixtureSettlements.find((s) => s.id === input.settlementId) ?? null;
      current = account({ name: input.name, settlement, complete: true });
      return Promise.resolve();
    }),
    loadAccessRequest: vi.fn<AuthApi['loadAccessRequest']>(() =>
      Promise.resolve({ app: { id: 'app-1', name: 'Claude' }, returnsTo: 'https://claude.ai/api/mcp/auth_callback' }),
    ),
    answerAccessRequest: vi.fn<AuthApi['answerAccessRequest']>(() => Promise.resolve('https://claude.ai/done')),
    listApps: vi.fn<AuthApi['listApps']>(() => Promise.resolve([])),
    disconnectApp: vi.fn<AuthApi['disconnectApp']>(() => Promise.resolve()),
  } satisfies AuthApi;
}
