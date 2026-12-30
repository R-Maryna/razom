import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { cleanup, sql } from '../supabase/tests/integration/helpers';
import { register, PASSWORD } from './helpers';

const registered: string[] = [];
const newEmail = () => {
  const email = `ssr-${randomUUID()}@example.test`;
  registered.push(email);
  return email;
};
test.afterAll(async () => {
  for (const email of registered) sql(`delete from auth.users where email='${email}'`);
  await cleanup();
});

const API = execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  .match(/^API_URL="?(.*?)"?$/m)![1]!;

const sessionCookies = async (context: BrowserContext) =>
  (await context.cookies()).filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name));

type Session = { access_token: string; refresh_token: string; expires_at: number };
const readSession = async (context: BrowserContext) => {
  const value = (await sessionCookies(context)).map((c) => c.value).join('');
  return JSON.parse(Buffer.from(value.replace(/^base64-/, ''), 'base64url').toString()) as Session;
};
const signedInAs = (page: Page, name: string) => expect(page.getByRole('banner').getByRole('link', { name: new RegExp(name) })).toBeVisible();

test('сесія в cookies, приватні відповіді не кешуються, дві людини не бачать одна одну', async ({ browser }) => {
  const people = await Promise.all(['Аліса', 'Борис'].map(async (name) => {
    const context = await browser.newContext();
    return { name, email: newEmail(), context, page: await context.newPage() };
  }));
  for (const { page, name, email } of people) await register(page, name, email);

  for (const { page, context, name, email } of people) {
    expect((await sessionCookies(context)).length).toBeGreaterThan(0);
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('sb-')))).toEqual([]);
    const response = await page.goto('/profile');
    expect(response!.headers()['cache-control']).toContain('no-store');
    // Сервер не вставляє особисті дані в HTML: вони приходять у браузер напряму з бази.
    expect(await response!.text()).not.toContain('@example.test');
    await signedInAs(page, name);
    await expect(page.getByText(email)).toBeVisible();
    for (const other of people) if (other.email !== email) await expect(page.getByText(other.email)).toHaveCount(0);
  }
  await Promise.all(people.map((p) => p.context.close()));
});

test('прострочена сесія оновлюється на сервері; зіпсована cookie не ламає сайт; вихід прибирає все', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await register(page, 'Віра', newEmail());

  // Прострочуємо сесію: proxy має оновити її ще до рендеру.
  const session = await readSession(context);
  const [first, ...rest] = await sessionCookies(context);
  const expired = 'base64-' + Buffer.from(JSON.stringify({ ...session, expires_at: 1 })).toString('base64url');
  for (const cookie of rest) await context.clearCookies({ name: cookie.name });
  await context.clearCookies({ name: first!.name });
  const base = first!.name.replace(/\.\d+$/, '');
  await context.addCookies([{ ...first!, name: base, value: expired }]);
  const response = await context.request.get('/profile');
  expect(response.headersArray().some((h) => h.name.toLowerCase() === 'set-cookie' && h.value.startsWith(base))).toBe(true);
  expect(response.headers()['cache-control']).toContain('no-store');
  expect((await readSession(context)).refresh_token).not.toBe(session.refresh_token);
  await page.goto('/profile');
  await signedInAs(page, 'Віра');

  await page.getByRole('button', { name: 'Вийти' }).click();
  await expect(page.getByRole('banner').getByRole('link', { name: 'Увійти' })).toBeVisible();
  expect(await sessionCookies(context)).toEqual([]);
  await page.goto('/profile');
  await expect(page.getByRole('main').getByRole('link', { name: 'Увійти' })).toBeVisible();

  await context.addCookies([{ name: base, value: 'base64-bm90LWEtc2Vzc2lvbg', url: page.url() }]);
  expect((await page.goto('/'))!.status()).toBe(200);
  await expect(page.getByRole('banner').getByRole('link', { name: 'Увійти' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('стара сесія з localStorage прибирається', async ({ page }) => {
  await page.goto('/safety');
  const key = `sb-${new URL(API).hostname.split('.')[0]}-auth-token`;
  await page.evaluate((k) => localStorage.setItem(k, '{"access_token":"old"}'), key);
  await page.reload();
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), key)).toBeNull();
});

test('PKCE callback: справжній код стає сесією один раз і лише в тому самому браузері', async ({ page, context, browser, request }) => {
  const email = newEmail();
  await page.goto('/register');
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Зареєструватися', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Перевірте пошту' })).toBeVisible();

  // Замість Google: посилання підтвердження того самого листа повертає код PKCE.
  const token = sql(`select t.token_hash from auth.one_time_tokens t join auth.users u on u.id=t.user_id where u.email='${email}' limit 1`);
  const verify = await request.get(`${API}/auth/v1/verify?token=${token}&type=signup`, { maxRedirects: 0 });
  const code = new URL(verify.headers()['location']!).searchParams.get('code');
  expect(code).toBeTruthy();

  const stranger = await browser.newContext();
  const other = await stranger.newPage();
  await other.goto(`/auth/callback?code=${code}`);
  await expect(other).toHaveURL('/auth/error');
  expect(await sessionCookies(stranger)).toEqual([]);
  await stranger.close();

  await context.addCookies([{ name: 'razom.oauthReturnTo', value: encodeURIComponent('/events/new'), url: page.url() }]);
  await page.goto(`/auth/callback?code=${code}`);
  await expect(page).toHaveURL('/onboarding?returnTo=%2Fevents%2Fnew');
  await expect(page.getByLabel('Ваше імʼя')).toBeVisible();
  expect((await sessionCookies(context)).length).toBeGreaterThan(0);
  expect((await context.cookies()).map((c) => c.name)).not.toContain('razom.oauthReturnTo');

  await context.clearCookies();
  await page.goto(`/auth/callback?code=${code}`);
  await expect(page).toHaveURL('/auth/error');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Увійти не вдалося');
  await page.getByRole('link', { name: 'Спробувати ще раз' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Вхід' })).toBeVisible();
});
