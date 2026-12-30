import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { cleanup, createEvent, createUser, sql } from '../supabase/tests/integration/helpers';
import { confirm, CONFIRM, linkFor, MAIL, PASSWORD, RECOVERY, register, signUp } from './helpers';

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

const newEmail = () => {
  const email = `e2e-${randomUUID()}@example.test`;
  registered.push(email);
  return email;
};
const password = (page: Page) => page.getByLabel('Пароль', { exact: true });

async function signIn(page: Page, email: string, value = PASSWORD) {
  await page.getByLabel('Електронна пошта').fill(email);
  await password(page).fill(value);
  await page.getByRole('button', { name: 'Увійти', exact: true }).press('Enter');
}

test('реєстрація з клавіатури, підтвердження посиланням, сесія, вихід і повторний вхід', async ({ page }) => {
  const email = newEmail();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`/register?returnTo=%2Fevents%2F${eventId}`);
  await accessible(page);
  await page.getByLabel('Електронна пошта').fill(email);
  await password(page).fill('1234567');
  await password(page).press('Enter');
  await expect(page.locator('.form-error', { hasText: 'Щонайменше 8 символів' })).toBeVisible();
  await password(page).fill(PASSWORD);
  await password(page).press('Enter');
  await expect(page.getByRole('heading', { name: 'Перевірте пошту' })).toBeVisible();
  await accessible(page);

  // Без підтвердження пошти входу немає.
  await page.goto('/login');
  await signIn(page, email);
  await expect(page.getByText('Пошту ще не підтверджено')).toBeVisible();

  const link = await linkFor(page.request, email, CONFIRM);
  // Саме відкриття посилання (як це робить поштовий сканер) його не витрачає.
  await page.request.get(link);
  await page.goto(link);
  await accessible(page);
  // Короткий пароль не витрачає посилання.
  await password(page).fill('1234567');
  await password(page).press('Enter');
  await expect(page.getByText('Пароль: щонайменше 8 символів')).toBeVisible();
  await password(page).fill(PASSWORD);
  await password(page).press('Enter');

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

  // Використане посилання вдруге не працює.
  await page.goto(link);
  await confirm(page);
  await expect(page).toHaveURL('/auth/error');

  await page.goto('/login?returnTo=%2Fevents%2Fnew');
  await accessible(page);
  await signIn(page, email, 'wrong-password');
  await expect(page.getByText('Не вдалося увійти')).toBeVisible();
  await signIn(page, email);
  await expect(page.getByLabel('Назва зустрічі')).toBeVisible();
  expect(errors).toEqual([]);
});

test('чужа адреса: вхід і реєстрація не розкривають, чи є акаунт', async ({ page, request }) => {
  const email = `nobody-${randomUUID()}@example.test`;
  await page.goto('/login');
  await signIn(page, email);
  await expect(page.getByText('Не вдалося увійти')).toBeVisible();
  const search = (await (await request.get(`${MAIL}/search?query=${encodeURIComponent(`to:${email}`)}`)).json()) as { messages: unknown[] };
  expect(search.messages).toHaveLength(0);

  // Наявна пошта при реєстрації отримує той самий екран, а пароль не змінюється.
  const taken = newEmail();
  await register(page, 'Ліда', taken);
  await page.context().clearCookies();
  await page.goto('/register');
  await page.getByLabel('Електронна пошта').fill(taken);
  await password(page).fill('another-password');
  await password(page).press('Enter');
  await expect(page.getByRole('heading', { name: 'Перевірте пошту' })).toBeVisible();
  await page.goto('/login');
  await signIn(page, taken, 'another-password');
  await expect(page.getByText('Не вдалося увійти')).toBeVisible();
});

test('відновлення пароля: лист, новий пароль, старий більше не діє', async ({ page }) => {
  const email = newEmail();
  await register(page, 'Петро', email);
  await page.context().clearCookies();

  await page.goto('/login');
  await page.getByRole('link', { name: 'Забули пароль?' }).click();
  await page.getByLabel('Електронна пошта').fill(email);
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name: 'Надіслати посилання' }).click();
  await expect(page.getByText(/Якщо для цієї адреси доступне відновлення/)).toBeVisible();

  const link = await linkFor(page.request, email, RECOVERY);
  await page.goto(link);
  await page.getByRole('button', { name: 'Продовжити' }).click();
  await expect(page).toHaveURL('/reset-password');
  await accessible(page);
  await page.getByLabel('Новий пароль', { exact: true }).fill('new-Password-2');
  await page.getByLabel('Повторіть пароль').fill('new-Password-3');
  await page.getByRole('button', { name: 'Зберегти пароль' }).click();
  await expect(page.getByText('Паролі не збігаються')).toBeVisible();
  await page.getByLabel('Повторіть пароль').fill('new-Password-2');
  await page.getByRole('button', { name: 'Зберегти пароль' }).click();
  await expect(page.getByText('Пароль змінено')).toBeVisible();

  // Позначку відновлення прибрано: повернутися на форму не можна.
  await page.goto('/reset-password');
  await expect(page.getByText('Посилання вже не дійсне')).toBeVisible();

  await page.context().clearCookies();
  await page.goto('/login');
  await signIn(page, email);
  await expect(page.getByText('Не вдалося увійти')).toBeVisible();
  await signIn(page, email, 'new-Password-2');
  await expect(page.getByRole('link', { name: /Петро/ })).toBeVisible();
});

test('звичайна сесія не відкриває зміну пароля, чужий token не приймається', async ({ page }) => {
  await register(page, 'Юля', newEmail());
  await page.goto('/reset-password');
  await expect(page.getByText('Посилання вже не дійсне')).toBeVisible();
  await page.goto('/auth/confirm?token_hash=unknown&type=recovery');
  await page.getByRole('button', { name: 'Продовжити' }).click();
  await expect(page).toHaveURL('/auth/error');
});

test('непідтверджену реєстрацію чужою людиною власник пошти не перетворює на її доступ', async ({ page, browser }) => {
  const email = newEmail();
  const stranger = await browser.newContext();
  const intruder = await stranger.newPage();
  await intruder.goto('/register');
  await intruder.getByLabel('Електронна пошта').fill(email);
  await password(intruder).fill('intruder-password');
  await password(intruder).press('Enter');
  await expect(intruder.getByRole('heading', { name: 'Перевірте пошту' })).toBeVisible();

  await page.waitForTimeout(1100);
  await signUp(page, email);
  await expect(page.getByLabel('Ваше імʼя')).toBeVisible();
  await intruder.goto('/login');
  await signIn(intruder, email, 'intruder-password');
  await expect(intruder.getByText('Не вдалося увійти')).toBeVisible();
  await stranger.close();
});

test('callback без сесії показує зрозумілу помилку', async ({ page }) => {
  await page.goto('/auth/callback?error=access_denied');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Увійти не вдалося');
});

test('чужа реєстрація й покинуте відновлення: старий пароль не лишається чинним', async ({ page, browser }) => {
  const email = newEmail();
  const stranger = await browser.newContext();
  const intruder = await stranger.newPage();
  await intruder.goto('/register');
  await intruder.getByLabel('Електронна пошта').fill(email);
  await password(intruder).fill('intruder-password');
  await password(intruder).press('Enter');
  await expect(intruder.getByRole('heading', { name: 'Перевірте пошту' })).toBeVisible();

  // Власник пошти відновлює пароль, але нового так і не задає.
  await page.waitForTimeout(1100);
  await page.goto('/forgot-password');
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByRole('button', { name: 'Надіслати посилання' }).click();
  await page.goto(await linkFor(page.request, email, RECOVERY));
  await page.getByRole('button', { name: 'Продовжити' }).click();
  await expect(page).toHaveURL('/reset-password');

  await intruder.goto('/login');
  await signIn(intruder, email, 'intruder-password');
  await expect(intruder.getByText('Не вдалося увійти')).toBeVisible();
  await stranger.close();
});

test('видалення акаунта з профілю: пароль, підтвердження, вихід', async ({ page }) => {
  const email = newEmail();
  await register(page, 'Ніна', email);
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Видалити акаунт' }).click();
  await page.getByLabel('Ваш пароль').fill(PASSWORD);
  await accessible(page);
  await page.getByRole('button', { name: 'Видалити назавжди' }).click();
  await expect(page.getByText('Акаунт видалено')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Увійти' })).toBeVisible();
  expect(sql(`select count(*) from auth.users where email='${email}'`)).toBe('0');
});
