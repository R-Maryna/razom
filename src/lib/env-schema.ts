import { z } from 'zod';

const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);

/** Старі ключі Supabase — це JWT; роль записана в payload. */
function isServiceRoleJwt(key: string): boolean {
  const payload = key.split('.')[1];
  if (!payload) return false;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return (JSON.parse(json) as { role?: unknown }).role === 'service_role';
  } catch {
    return false;
  }
}

const isPlaceholder = (value: string) => value.includes('YOUR_');
const httpUrl = (message: string) => z.url({ protocol: /^https?$/, error: message });

const envSchema = z
  .object({
    VITE_SUPABASE_URL: z.preprocess(
      emptyToUndefined,
      httpUrl('має бути http(s) URL')
        .refine((v) => !isPlaceholder(v), 'містить приклад YOUR_… замість значення')
        .optional(),
    ),
    VITE_SUPABASE_PUBLISHABLE_KEY: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .refine((v) => !isPlaceholder(v), 'містить приклад YOUR_… замість значення')
        .refine(
          (v) => !v.startsWith('sb_secret_') && !isServiceRoleJwt(v),
          'це секретний ключ; у frontend дозволено лише publishable key',
        )
        .optional(),
    ),
    VITE_APP_URL: z.preprocess(emptyToUndefined, httpUrl('має бути http(s) URL').optional()),
    VITE_GOOGLE_AUTH_ENABLED: z.preprocess(
      emptyToUndefined,
      z.enum(['true', 'false'], { error: 'має бути true або false' }).default('false'),
    ),
  })
  .refine((v) => !v.VITE_SUPABASE_URL === !v.VITE_SUPABASE_PUBLISHABLE_KEY, {
    path: ['VITE_SUPABASE_URL'],
    error: 'URL і VITE_SUPABASE_PUBLISHABLE_KEY потрібно задати разом',
  });

export interface AppEnv {
  /** null, доки Supabase не підключено (етапи 0–1). */
  supabase: { url: string; publishableKey: string } | null;
  appUrl: string | null;
  googleAuthEnabled: boolean;
}

/** Повідомлення про помилку називає змінну, але ніколи не містить її значення. */
export function parseEnv(raw: Record<string, unknown>): AppEnv {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((i) => `- ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Некоректна конфігурація середовища:\n${details.join('\n')}`);
  }
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey } = result.data;
  return {
    supabase: url && publishableKey ? { url, publishableKey } : null,
    appUrl: result.data.VITE_APP_URL ?? null,
    googleAuthEnabled: result.data.VITE_GOOGLE_AUTH_ENABLED === 'true',
  };
}

/** Усе з префіксом VITE_ публічне, тому секретів із такими назвами бути не може. */
export function assertNoSecretNames(names: string[]): void {
  const suspicious = names.filter((n) => /SECRET|SERVICE_ROLE|PASSWORD|SMTP/i.test(n));
  if (suspicious.length > 0) {
    throw new Error(`Секрети не можна передавати через VITE_*: ${suspicious.join(', ')}`);
  }
}
