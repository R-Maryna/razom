// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@/lib/supabase/server';
import { POST } from './route';

const verify = vi.fn();
const complete = vi.fn();
const set = vi.fn();
const update = vi.fn();
const signOut = vi.fn();
const remove = vi.fn();
vi.mock('next/headers', () => ({ cookies: () => Promise.resolve({ set, delete: remove }) }));
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  verify.mockResolvedValue({ data: { user: { id: 'u1', email_confirmed_at: '2020-01-01T00:00:00Z' } }, error: null });
  update.mockResolvedValue({ error: null });
  complete.mockResolvedValue({ data: true });
  vi.mocked(createClient).mockResolvedValue({ auth: { verifyOtp: verify, updateUser: update, signOut }, rpc: complete } as never);
});

const ok = { token_hash: 't', type: 'email' };
const confirmedNow = () => verify.mockResolvedValue({ data: { user: { id: 'u1', email_confirmed_at: new Date().toISOString() } }, error: null });

const call = async (fields: Record<string, string>, headers: Record<string, string> = { 'sec-fetch-site': 'same-origin' }) => {
  const response = await POST(
    new NextRequest('http://localhost:3000/auth/confirm/verify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', host: 'evil.example', ...headers },
      body: new URLSearchParams(fields).toString(),
    }),
  );
  expect(response.status).toBe(303);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  return response.headers.get('location');
};

describe('підтвердження з листа', () => {
  it('підтверджує пошту й повертає на збережену сторінку', async () => {
    const headers = { 'sec-fetch-site': 'same-origin', cookie: 'razom.oauthReturnTo=%2Fevents%2Fnew' };
    expect(await call(ok, headers)).toBe('/events/new');
    expect(verify).toHaveBeenCalledWith({ token_hash: 't', type: 'email' });
    // Давно підтверджена пошта: пароль не чіпаємо.
    expect(update).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it('без профілю веде на його заповнення', async () => {
    complete.mockResolvedValue({ data: false });
    expect(await call(ok)).toBe('/onboarding?returnTo=%2F');
  });

  it('відновлення веде на новий пароль із короткою позначкою', async () => {
    expect(await call({ token_hash: 't', type: 'recovery' })).toBe('/reset-password');
    expect(set).toHaveBeenCalledWith('razom.recovery', 'u1', expect.objectContaining({ maxAge: 600 }));
  });

  it.each([{ type: 'email' }, { token_hash: 't', type: 'magiclink' }] as Record<string, string>[])('відхиляє неповний чи чужий запит %o', async (fields) => {
    expect(await call(fields)).toBe('/auth/error');
    expect(verify).not.toHaveBeenCalled();
  });

  it.each([{ 'sec-fetch-site': 'cross-site' }, { origin: 'https://evil.example' }, {}] as Record<string, string>[])('не приймає форму з чужого сайту %o', async (headers) => {
    expect(await call(ok, headers)).toBe('/auth/error');
    expect(verify).not.toHaveBeenCalled();
  });

  it('використане посилання веде на помилку', async () => {
    verify.mockResolvedValue({ data: { user: null }, error: new Error('expired') });
    expect(await call(ok)).toBe('/auth/error');
  });

  it('щойно підтверджена пошта: чужий пароль скасовано, анкета запитає свій', async () => {
    confirmedNow();
    complete.mockResolvedValue({ data: false });
    expect(await call(ok)).toBe('/onboarding?returnTo=%2F');
    expect(update).toHaveBeenCalledOnce();
    expect(signOut).toHaveBeenCalledWith({ scope: 'others' });
    expect(set).toHaveBeenCalledWith('razom.setPassword', 'u1', expect.objectContaining({ path: '/' }));
  });

  it('якщо чужий пароль скасувати не вдалося, сесії немає', async () => {
    confirmedNow();
    update.mockResolvedValue({ error: { code: 'unexpected_failure' } });
    expect(await call(ok)).toBe('/auth/error');
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(set).not.toHaveBeenCalled();
  });

  it('відновлення щойно підтвердженої пошти одразу скасовує старий пароль', async () => {
    confirmedNow();
    expect(await call({ token_hash: 't', type: 'recovery' })).toBe('/reset-password');
    expect(update).toHaveBeenCalledOnce();
  });

  it('звичайне відновлення пароль не чіпає, доки людина не задасть новий', async () => {
    await call({ token_hash: 't', type: 'recovery' });
    expect(update).not.toHaveBeenCalled();
  });
});
