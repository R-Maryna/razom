import type { Settlement } from '@/features/settlements/types';

export interface AuthUser {
  id: string;
  email: string;
}

export interface Policy {
  terms: string;
  privacy: string;
}

export interface Account {
  /** null, доки профіль не створено. */
  name: string | null;
  settlement: Settlement | null;
  /** Є профіль і згода з чинними версіями. */
  complete: boolean;
  policy: Policy;
  joinedIds: string[];
  organizedIds: string[];
}

export interface ProfileInput {
  name: string;
  settlementId: string;
  /** Версії, з якими людина щойно погодилась. */
  policy: Policy;
}

export type AuthFailureKind = 'rate' | 'code' | 'policy' | 'upcoming' | 'reauth' | 'unavailable' | 'unknown';

export class AuthFailure extends Error {
  constructor(readonly kind: AuthFailureKind) {
    super(kind);
  }
}

export const authMessages: Record<AuthFailureKind, string> = {
  rate: 'Забагато спроб. Зачекайте хвилину й спробуйте ще раз.',
  code: 'Код неправильний або вже не дійсний. Перевірте цифри чи надішліть новий.',
  policy: 'Умови оновилися. Перегляньте їх і підтвердьте згоду ще раз.',
  upcoming: 'Спершу скасуйте майбутні зустрічі, на які вже записалися люди: «Мої зустрічі» → «Я організовую».',
  reauth: 'Підтвердження застаріло. Надішліть новий код і спробуйте ще раз.',
  unavailable: 'Вхід зараз не підключено.',
  unknown: 'Не вдалося виконати дію. Перевірте з’єднання та спробуйте ще раз.',
};

export const messageFor = (error: unknown) => authMessages[error instanceof AuthFailure ? error.kind : 'unknown'];

export interface AuthApi {
  /** undefined — сесію ще перевіряємо; null — гість. */
  initialUser: AuthUser | null | undefined;
  onUserChange: (listener: (user: AuthUser | null) => void) => () => void;
  sendCode: (email: string, register: boolean) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<AuthUser>;
  signInWithGoogle: (redirectTo: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Сервер вимагає щойно підтвердженого входу. */
  deleteAccount: () => Promise<void>;
  loadPolicy: () => Promise<Policy>;
  loadAccount: (userId: string) => Promise<Account>;
  saveProfile: (input: ProfileInput) => Promise<void>;
}
