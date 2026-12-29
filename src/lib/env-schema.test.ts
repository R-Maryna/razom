import { describe, expect, it } from 'vitest';
import { assertNoSecretNames, parseEnv } from './env-schema';

const url = 'https://example.supabase.co';
const jwt = (role: string) => `header.${btoa(JSON.stringify({ role }))}.signature`;

describe('parseEnv', () => {
  it('працює без змінних, доки Supabase не підключено', () => {
    expect(parseEnv({})).toEqual({ supabase: null, appUrl: null, googleAuthEnabled: false });
    expect(parseEnv({ NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' }).supabase).toBeNull();
  });

  it('приймає повну публічну конфігурацію', () => {
    expect(
      parseEnv({
        NEXT_PUBLIC_SUPABASE_URL: url,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
        NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
        NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: 'true',
      }),
    ).toEqual({
      supabase: { url, publishableKey: 'sb_publishable_test' },
      appUrl: 'http://localhost:3000',
      googleAuthEnabled: true,
    });
    expect(
      parseEnv({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: jwt('anon') }).supabase,
    ).not.toBeNull();
  });

  it.each(['sb_secret_abc', jwt('service_role')])('відхиляє секретний ключ і не друкує його', (key) => {
    const parse = () => parseEnv({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key });
    expect(parse).toThrow(/секретний ключ/);
    expect(parse).not.toThrow(key);
  });

  it.each([
    ['лише URL', { NEXT_PUBLIC_SUPABASE_URL: url }],
    ['лише ключ', { NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' }],
    ['не http(s)', { NEXT_PUBLIC_APP_URL: 'javascript:alert(1)' }],
    ['невідомий прапорець', { NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: 'yes' }],
    ['приклад з .env.example', { NEXT_PUBLIC_SUPABASE_URL: 'https://YOUR_PROJECT_REF.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'YOUR_PUBLIC_PUBLISHABLE_KEY' }],
  ])('відхиляє: %s', (_name, raw) => {
    expect(() => parseEnv(raw)).toThrow(/Некоректна конфігурація/);
  });
});

it('забороняє секретні назви з префіксом NEXT_PUBLIC_', () => {
  expect(() => assertNoSecretNames(['NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY'])).toThrow();
  expect(() => assertNoSecretNames(['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'])).not.toThrow();
});
