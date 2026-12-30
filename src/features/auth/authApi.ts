import type { Settlement } from '@/features/settlements/types';

export interface AuthUser {
  id: string;
  /** Порожній для входу лише за телефоном (буде на етапі 3). */
  email: string;
  /** Є спосіб входу поштою. Людина лише з Google пароля не має. */
  hasPassword: boolean;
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

export interface RequestingApp {
  id: string;
  /** Назву застосунок вказує сам, її ніхто не перевіряє. */
  name: string;
}

export interface ConnectedApp extends RequestingApp {
  connectedAt: string;
}

/** Запит застосунку на доступ; redirect — згоду вже надано раніше, лишилося повернутися. */
export type AccessRequest = { app: RequestingApp; returnsTo: string } | { redirect: string };

export type AuthFailureKind = 'expired' | 'rate' | 'credentials' | 'unconfirmed' | 'weak' | 'long' | 'same' | 'session' | 'policy' | 'upcoming' | 'reauth' | 'unavailable' | 'unknown';

export class AuthFailure extends Error {
  constructor(readonly kind: AuthFailureKind) {
    super(kind);
  }
}

export const authMessages: Record<AuthFailureKind, string> = {
  rate: 'Забагато спроб. Зачекайте хвилину й спробуйте ще раз.',
  credentials: 'Не вдалося увійти. Перевірте дані та спробуйте ще раз.',
  unconfirmed: 'Пошту ще не підтверджено. Відкрийте лист і натисніть «Підтвердити email».',
  weak: 'Пароль надто простий: щонайменше 8 символів.',
  long: 'Пароль задовгий: не більше 72 байтів (близько 36 літер кирилицею).',
  same: 'Новий пароль має відрізнятися від попереднього.',
  session: 'Час на зміну пароля минув. Скористайтеся «Забули пароль?» на сторінці входу.',
  policy: 'Умови оновилися. Перегляньте їх і підтвердьте згоду ще раз.',
  upcoming: 'Спершу скасуйте майбутні зустрічі, на які вже записалися люди: «Мої зустрічі» → «Я організовую».',
  reauth: 'Щоб видалити акаунт, увійдіть ще раз і повторіть.',
  expired: 'Цей запит уже недійсний. Поверніться до застосунку й почніть підключення ще раз.',
  unavailable: 'Вхід зараз не підключено.',
  unknown: 'Не вдалося виконати дію. Перевірте з’єднання та спробуйте ще раз.',
};

export const messageFor = (error: unknown) => authMessages[error instanceof AuthFailure ? error.kind : 'unknown'];

export interface AuthApi {
  /** undefined — сесію ще перевіряємо; null — гість. */
  initialUser: AuthUser | null | undefined;
  onUserChange: (listener: (user: AuthUser | null) => void) => () => void;
  /**
   * 'exists' — лише коли провайдер прямо каже, що пошта зайнята.
   * 'sent' не означає, що акаунт новий: із підтвердженням пошти Supabase це приховує.
   */
  signUp: (email: string) => Promise<'sent' | 'exists'>;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  resendConfirmation: (email: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  /** Для свіжого входу (посилання з листа); інші пристрої після цього виходять. */
  updatePassword: (password: string) => Promise<void>;
  signInWithGoogle: (redirectTo: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Сервер вимагає щойно підтвердженого входу. */
  deleteAccount: () => Promise<void>;
  loadPolicy: () => Promise<Policy>;
  loadAccount: (userId: string) => Promise<Account>;
  saveProfile: (input: ProfileInput) => Promise<void>;

  loadAccessRequest: (id: string) => Promise<AccessRequest>;
  /** Повертає адресу, на яку застосунок чекає людину. */
  answerAccessRequest: (id: string, allow: boolean) => Promise<string>;
  listApps: () => Promise<ConnectedApp[]>;
  disconnectApp: (id: string) => Promise<void>;
}
