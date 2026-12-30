import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { cleanup, createEvent, createUser, sql } from '../supabase/tests/integration/helpers';
import { codeFor, MAIL, register } from './helpers';

let eventId: string;
test.beforeAll(async () => {
  eventId = await createEvent(await createUser({ name: 'Організатор' }), { p_title: 'Зустріч для перевірки входу' });
});
const registered: string[] = [];
test.afterAll(async () => {
  for (const email of registered) sql(`delete from auth.users where email='${email}'`);
  await cleanup();
});

async function accessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
}

test('реєстрація з клавіатури, повернення до зустрічі, сесія, вихід і повторний вхід', async ({ page, request }) => {
  const email = `e2e-${randomUUID()}@example.test`;
  registered.push(email);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`/register?returnTo=%2Fevents%2F${eventId}`);
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByRole('button', { name: 'Отримати код' }).press('Enter');

  const input = page.getByLabel('Код із листа (6 цифр)');
  await expect(input).toBeFocused();
  await accessible(page);
  const code = await codeFor(request, email);
  await page.keyboard.type(code === '000000' ? '111111' : '000000');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Код неправильний або вже не дійсний')).toBeVisible();
  await input.fill(code);
  await page.keyboard.press('Enter');

  // Профіль лише з клавіатури: пошук у довіднику, стрілка, Enter, Tab до підтвердження.
  await page.getByLabel('Ваше імʼя').fill('Олена');
  const search = page.getByRole('combobox', { name: 'Населений пункт' });
  await search.fill('Рівне');
  await expect(page.getByRole('option').first()).toContainText('Рівненська область');
  await search.press('ArrowDown');
  await search.press('Enter');
  await accessible(page);
  await page.getByRole('button', { name: 'Підтвердити', exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Змінити' })).toBeFocused();
  await page.getByLabel(/Приймаю умови/).press('Space');
  await page.getByRole('button', { name: 'Зберегти й продовжити' }).press('Enter');

  await expect(page).toHaveURL(`/events/${eventId}`);
  await expect(page.getByRole('button', { name: 'Підтвердити участь' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('link', { name: /Олена/ })).toBeVisible();

  await page.goto('/profile');
  await expect(page.getByText(email)).toBeVisible();
  await accessible(page);
  await page.getByRole('button', { name: 'Вийти' }).click();
  await expect(page.getByRole('link', { name: 'Увійти' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('link', { name: 'Увійти' })).toBeVisible();

  // Повторний вхід тим самим email: профіль уже є.
  await page.waitForTimeout(1100);
  await page.goto('/login?returnTo=%2Fevents%2Fnew');
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByRole('button', { name: 'Отримати код' }).click();
  await expect(input).toBeVisible();
  await expect.poll(() => codeFor(request, email)).not.toBe(code);
  await input.fill(await codeFor(request, email));
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Назва зустрічі')).toBeVisible();
  expect(errors).toEqual([]);
});

test('вхід із невідомою адресою не розкриває цього й не створює акаунт', async ({ page, request }) => {
  const email = `nobody-${randomUUID()}@example.test`;
  await page.goto('/login');
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByRole('button', { name: 'Отримати код' }).click();
  await expect(page.getByText(/Якщо адреса зареєстрована/)).toBeVisible();
  const search = (await (await request.get(`${MAIL}/search?query=${encodeURIComponent(`to:${email}`)}`)).json()) as { messages: unknown[] };
  expect(search.messages).toHaveLength(0);
});

test('callback без сесії показує зрозумілу помилку', async ({ page }) => {
  await page.goto('/auth/callback?error=access_denied');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Увійти не вдалося');
});

test('видалення акаунта з профілю: новий код, підтвердження, вихід', async ({ page, request }) => {
  const email = `e2e-${randomUUID()}@example.test`;
  registered.push(email);
  await register(page, 'Ніна', email);
  const first = await codeFor(request, email);
  await page.goto('/profile');
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name: 'Видалити акаунт' }).click();
  await page.getByRole('button', { name: 'Надіслати код на пошту' }).click();
  await expect.poll(() => codeFor(request, email)).not.toBe(first);
  await page.getByLabel('Код із листа для видалення (6 цифр)').fill(await codeFor(request, email));
  await accessible(page);
  await page.getByRole('button', { name: 'Видалити назавжди' }).click();
  await expect(page.getByText('Акаунт видалено')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Увійти' })).toBeVisible();
  expect(sql(`select count(*) from auth.users where email='${email}'`)).toBe('0');
});
