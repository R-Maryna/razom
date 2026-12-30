import { describe, expect, it, vi } from 'vitest';
import { createSupabaseAuthApi } from './supabaseAuthApi';

const api = (response: object) => {
  const signUp = vi.fn(() => Promise.resolve(response));
  return { signUp, api: createSupabaseAuthApi({ auth: { signUp } } as never) };
};
const error = (code: string | undefined, message = 'x') => ({ data: {}, error: { code, message } });

describe('відповіді Supabase на реєстрацію', () => {
  it.each([
    ['новий акаунт', { identities: [{ id: '1' }] }],
    ['наявний підтверджений (прихована відповідь)', { identities: [] }],
    ['наявний непідтверджений', { identities: [{ id: '1' }], created_at: '2020-01-01' }],
    ['відповідь без користувача', null],
  ])('%s — однаково «лист надіслано»', async (_name, user) => {
    await expect(api({ data: { user }, error: null }).api.signUp('a@example.test')).resolves.toBe('sent');
  });

  it.each(['user_already_exists', 'email_exists'])('пряма відповідь %s — «уже зареєстровані»', async (code) => {
    await expect(api(error(code)).api.signUp('a@example.test')).resolves.toBe('exists');
  });

  it('помилка мережі не видається за відповідь про акаунт', async () => {
    await expect(api(error(undefined, 'Failed to fetch')).api.signUp('a@example.test')).rejects.toMatchObject({ kind: 'unknown' });
  });

  it('пароль щоразу випадковий', async () => {
    const { api: auth, signUp } = api({ data: {}, error: null });
    await auth.signUp('a@example.test');
    await auth.signUp('a@example.test');
    const [first, second] = signUp.mock.calls.map((call) => (call as unknown as [{ password: string }])[0].password);
    expect(first).not.toBe(second);
  });
});
