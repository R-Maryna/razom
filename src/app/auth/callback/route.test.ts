// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@/lib/supabase/server';
import { GET } from './route';

const exchange = vi.fn();
const complete = vi.fn();
const remove = vi.fn();
vi.mock('next/headers', () => ({ cookies: () => Promise.resolve({ delete: remove }) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  exchange.mockResolvedValue({ error: null });
  complete.mockResolvedValue({ data: true });
  vi.mocked(createClient).mockResolvedValue({ auth: { exchangeCodeForSession: exchange }, rpc: complete } as never);
});

const call = async (query: string, returnTo?: string) => {
  const headers: Record<string, string> = { host: 'evil.example' };
  if (returnTo) headers.cookie = `razom.oauthReturnTo=${encodeURIComponent(returnTo)}`;
  const response = await GET(new NextRequest(`http://localhost:3000/auth/callback${query}`, { headers }));
  expect(response.status).toBe(303);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  return response.headers.get('location');
};

describe('callback входу', () => {
  it('обмінює код і повертає на збережену сторінку відносною адресою', async () => {
    expect(await call('?code=abc', '/events/new')).toBe('/events/new');
    expect(exchange).toHaveBeenCalledWith('abc');
    expect(remove).toHaveBeenCalledWith('razom.oauthReturnTo');
  });

  it('без завершеного профілю веде на його заповнення', async () => {
    complete.mockResolvedValue({ data: false });
    expect(await call('?code=abc', '/events/new')).toBe('/onboarding?returnTo=%2Fevents%2Fnew');
  });

  it.each(['https://evil.example', '//evil.example', '/\\evil.example', '/auth/callback'])(
    'не переходить за небезпечним returnTo %s',
    async (returnTo) => {
      expect(await call('?code=abc', returnTo)).toBe('/');
    },
  );

  it.each(['', '?error=access_denied', '?code=abc&error=server_error'])('без коду або з помилкою %s не входить', async (query) => {
    expect(await call(query)).toBe('/auth/error');
    expect(exchange).not.toHaveBeenCalled();
  });

  it('відхилений код веде на сторінку помилки', async () => {
    exchange.mockResolvedValue({ error: new Error('bad code') });
    expect(await call('?code=used')).toBe('/auth/error');
  });
});
