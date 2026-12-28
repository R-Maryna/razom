import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const MAIL = 'http://127.0.0.1:54324/api/v1';

/** Читає код із локального Mailpit; справжні листи не надсилаються. */
async function codeFor(request: APIRequestContext, email: string): Promise<string> {
  let code = '';
  await expect
    .poll(async () => {
      const search: unknown = await (await request.get(`${MAIL}/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
      const id = (search as { messages: { ID: string; Subject: string }[] }).messages[0]?.ID;
      if (!id) return '';
      const message = (await (await request.get(`${MAIL}/message/${id}`)).json()) as { Text: string; Subject: string };
      expect(message.Subject).toBe('Код підтвердження — Разом');
      return (code = message.Text.match(/\b\d{6}\b/)?.[0] ?? '');
    })
    .toMatch(/^\d{6}$/);
  return code;
}

async function accessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
}

test('реєстрація з клавіатури, повернення до зустрічі, сесія, вихід і повторний вхід', async ({ page, request }) => {
  const email = `e2e-${randomUUID()}@example.test`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/register?returnTo=%2Fevents%2Fdemo-1');
  await page.getByLabel('Ваше імʼя').fill('Олена');
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByLabel(/Приймаю умови/).press('Space');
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

  await expect(page).toHaveURL('/events/demo-1');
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
  await expect(page.getByRole('alert')).toContainText('Увійти не вдалося');
});
