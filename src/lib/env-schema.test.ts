import { describe, expect, it } from 'vitest';
import { assertNoSecretNames, parseEnv } from './env-schema';

const url = 'https://example.supabase.co';
const jwt = (role: string) => `header.${btoa(JSON.stringify({ role }))}.signature`;

describe('parseEnv', () => {
  it('працює без змінних, доки Supabase не підключено', () => {
    expect(parseEnv({})).toEqual({ supabase: null, appUrl: null, googleAuthEnabled: false });
    expect(parseEnv({ VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' }).supabase).toBeNull();
  });

  it('приймає повну публічну конфігурацію', () => {
    expect(
      parseEnv({
        VITE_SUPABASE_URL: url,
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
        VITE_APP_URL: 'http://localhost:5173',
        VITE_GOOGLE_AUTH_ENABLED: 'true',
      }),
    ).toEqual({
      supabase: { url, publishableKey: 'sb_publishable_test' },
      appUrl: 'http://localhost:5173',
      googleAuthEnabled: true,
    });
    expect(
      parseEnv({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: jwt('anon') }).supabase,
    ).not.toBeNull();
  });

  it.each(['sb_secret_abc', jwt('service_role')])('відхиляє секретний ключ і не друкує його', (key) => {
    const parse = () => parseEnv({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key });
    expect(parse).toThrow(/секретний ключ/);
    expect(parse).not.toThrow(key);
  });

  it.each([
    ['лише URL', { VITE_SUPABASE_URL: url }],
    ['лише ключ', { VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' }],
    ['не http(s)', { VITE_APP_URL: 'javascript:alert(1)' }],
    ['невідомий прапорець', { VITE_GOOGLE_AUTH_ENABLED: 'yes' }],
    ['приклад з .env.example', { VITE_SUPABASE_URL: 'https://YOUR_PROJECT_REF.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'YOUR_PUBLIC_PUBLISHABLE_KEY' }],
  ])('відхиляє: %s', (_name, raw) => {
    expect(() => parseEnv(raw)).toThrow(/Некоректна конфігурація/);
  });
});

it('забороняє секретні назви з префіксом VITE_', () => {
  expect(() => assertNoSecretNames(['VITE_SUPABASE_SERVICE_ROLE_KEY'])).toThrow();
  expect(() => assertNoSecretNames(['VITE_SUPABASE_PUBLISHABLE_KEY'])).not.toThrow();
});
