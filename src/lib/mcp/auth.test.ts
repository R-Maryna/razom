// @vitest-environment node
import { createClient } from '@supabase/supabase-js';
import { beforeEach, expect, it, vi } from 'vitest';
import { authenticate } from './auth';

const getUser = vi.fn();
vi.mock('server-only', () => ({}));
vi.mock('@/lib/env', () => ({ env: { supabase: { url: 'http://localhost', publishableKey: 'k' }, appUrl: null } }));
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }));
beforeEach(() => vi.mocked(createClient).mockReturnValue({ auth: { getUser } } as never));

const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`;
const ask = (value?: string) => authenticate(new Request('http://localhost/mcp', value ? { headers: { Authorization: `Bearer ${value}` } } : {}));

it('приймає лише чинний токен підключеного застосунку', async () => {
  expect(await ask()).toBeNull();
  getUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null });
  expect(await ask(token({ sub: 'u1' }))).toBeNull();
  expect(await ask(token({ sub: 'u1', client_id: 'app' }))).toHaveProperty('client');
  getUser.mockResolvedValue({ data: { user: null }, error: { status: 403 } });
  expect(await ask(token({ client_id: 'app' }))).toBeNull();
});

it.each([undefined, 0, 429, 500])('збій Supabase (%s) — не привід входити знову', async (status) => {
  getUser.mockResolvedValue({ data: { user: null }, error: { status } });
  expect(await ask(token({ client_id: 'app' }))).toBeUndefined();
});
