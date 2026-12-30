import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { anonClient, cleanup, createEvent, createUser, sql } from '../supabase/tests/integration/helpers';
import { CONFIRM, linkFor, MAIL, PASSWORD, RECOVERY, register } from './helpers';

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

test('реєстрація з клавіатури, підтвердження посиланням, сесія, вихід і повторний вхід', async ({ page, browser }) => {
  const email = newEmail();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`/register?returnTo=%2Fevents%2F${eventId}`);
  await accessible(page);
  await expect(password(page)).toHaveCount(0);
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByLabel('Електронна пошта').press('Enter');
  await expect(page.getByRole('heading', { name: 'Перевірте пошту' })).toBeVisible();
  await accessible(page);

  const link = await linkFor(page.request, email, CONFIRM);
  // Сканер, який відкриває посилання без нашої cookie, його не витрачає.
  await (await browser.newContext()).request.get(new URL(link, page.url()).href);
  // Той самий браузер: одразу анкета, без другої кнопки.
  await page.goto(link);
  await expect(page).toHaveURL(/\/onboarding/);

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
  await password(page).fill('1234567');
  await page.getByLabel(/Приймаю умови/).press('Space');
  await page.getByRole('button', { name: 'Зберегти й продовжити' }).press('Enter');
  await expect(page.getByText('Щонайменше 8 символів', { exact: true }).and(page.locator('.form-error'))).toBeVisible();
  await password(page).fill(PASSWORD);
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
  await page.getByRole('button', { name: 'Підтвердити', exact: true }).click();
  await expect(page).toHaveURL('/auth/error');

  await page.goto('/login?returnTo=%2Fevents%2Fnew');
  await accessible(page);
  // Вікно входу відкривається порожнім і не просить браузер підставити пароль.
  await expect(page.getByLabel('Пароль', { exact: true })).toHaveValue('');
  await expect(page.getByLabel('Пароль', { exact: true })).toHaveAttribute('autocomplete', 'new-password');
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
  await page.getByLabel('Електронна пошта').press('Enter');
  await expect(page.getByRole('heading', { name: 'Перевірте пошту' })).toBeVisible();
  // Повторна реєстрація нічого не змінила: старий пароль діє.
  await page.goto('/login');
  await signIn(page, taken);
  await expect(page.getByRole('link', { name: /Ліда/ })).toBeVisible();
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
  // Той самий браузер: одразу форма нового пароля.
  await page.goto(link);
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

/** Чужинець реєструє вашу пошту зі своїм паролем напряму через API, оминаючи сайт. */
const intruderSignUp = async (email: string) => {
  expect((await anonClient().auth.signUp({ email, password: 'intruder-password' })).error).toBeNull();
};
const intruderCanSignIn = async (email: string) =>
  !(await anonClient().auth.signInWithPassword({ email, password: 'intruder-password' })).error;

test('чужа реєстрація на вашу пошту не дає доступу після підтвердження', async ({ page }) => {
  const email = newEmail();
  await intruderSignUp(email);
  await page.waitForTimeout(1100);
  await register(page, 'Ганна', email);
  expect(await intruderCanSignIn(email)).toBe(false);
});

test('чужа реєстрація й покинуте відновлення: чужий пароль не лишається чинним', async ({ page }) => {
  const email = newEmail();
  await intruderSignUp(email);
  // Власник пошти відновлює пароль, але нового так і не задає.
  await page.waitForTimeout(1100);
  await page.goto('/forgot-password');
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByRole('button', { name: 'Надіслати посилання' }).click();
  await page.goto(await linkFor(page.request, email, RECOVERY));
  await expect(page).toHaveURL('/reset-password');
  expect(await intruderCanSignIn(email)).toBe(false);
});

test('лист, відкритий на іншому пристрої, чекає на кнопку', async ({ page, browser }) => {
  const email = newEmail();
  await page.goto('/register');
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByLabel('Електронна пошта').press('Enter');
  const link = await linkFor(page.request, email, CONFIRM);

  const phone = await browser.newContext();
  const other = await phone.newPage();
  await other.goto(new URL(link, page.url()).href);
  await accessible(other);
  await expect(other).toHaveURL(/\/auth\/confirm/);
  await other.getByRole('button', { name: 'Підтвердити', exact: true }).click();
  await expect(other.getByLabel('Ваше імʼя')).toBeVisible();
  await phone.close();
});

test('лист відновлення на іншому пристрої чекає на кнопку', async ({ page, browser }) => {
  const email = newEmail();
  await register(page, 'Олег', email);
  await page.context().clearCookies();
  await page.goto('/forgot-password');
  await page.getByLabel('Електронна пошта').fill(email);
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name: 'Надіслати посилання' }).click();
  const link = await linkFor(page.request, email, RECOVERY);

  const phone = await browser.newContext();
  const other = await phone.newPage();
  await other.goto(new URL(link, page.url()).href);
  await expect(other).toHaveURL(/\/auth\/confirm/);
  await other.getByRole('button', { name: 'Продовжити' }).click();
  await expect(other.getByLabel('Новий пароль', { exact: true })).toBeVisible();
  await phone.close();
});

test('реєстрація з наявною поштою на телефоні: той самий екран, вхід із підставленою поштою', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const confirmed = newEmail();
  await register(page, 'Зоя', confirmed);
  await page.context().clearCookies();
  const unconfirmed = newEmail();
  await intruderSignUp(unconfirmed);
  await page.waitForTimeout(1100);

  for (const email of [confirmed, unconfirmed, newEmail()]) {
    await page.goto('/register');
    await page.getByLabel('Електронна пошта').fill(email);
    await page.getByLabel('Електронна пошта').press('Enter');
    const dialogOrPage = page.getByRole('main');
    await expect(dialogOrPage.getByRole('heading', { name: 'Перевірте пошту' })).toBeVisible();
    for (const control of [
      dialogOrPage.getByRole('link', { name: 'Увійти' }),
      dialogOrPage.getByRole('link', { name: 'Відновити пароль' }),
      dialogOrPage.getByRole('button', { name: 'Зареєструватися з іншою поштою' }),
    ]) {
      expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await accessible(page);
  }

  await page.getByRole('main').getByRole('link', { name: 'Відновити пароль' }).click();
  await expect(page.getByLabel('Електронна пошта')).toHaveValue(/@example\.test$/);
  expect(page.url()).not.toContain('example.test');
});

test('реєстрація без мережі: зрозуміла помилка, пошта лишається', async ({ page }) => {
  await page.route('**/auth/v1/signup**', (route) => route.abort());
  await page.goto('/register');
  await page.getByLabel('Електронна пошта').fill('net@example.test');
  await page.getByLabel('Електронна пошта').press('Enter');
  await expect(page.getByText('Перевірте з’єднання')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel('Електронна пошта')).toHaveValue('net@example.test');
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
