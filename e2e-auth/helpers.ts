import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const MAIL = 'http://127.0.0.1:54324/api/v1';

export const PASSWORD = 'e2e-Password-1';

interface Mail {
  Subject: string;
  HTML: string;
}

async function mails(request: APIRequestContext, email: string): Promise<{ ID: string }[]> {
  const search: unknown = await (await request.get(`${MAIL}/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
  return (search as { messages: { ID: string }[] }).messages;
}

/** Посилання з останнього листа в локальному Mailpit (шлях без адреси сайту); справжні листи не надсилаються. */
export async function linkFor(request: APIRequestContext, email: string, subject: string, seen = 0): Promise<string> {
  let link = '';
  await expect
    .poll(async () => {
      const list = await mails(request, email);
      const id = list[0]?.ID;
      // Чекаємо на лист, новіший за вже наявні.
      if (!id || list.length <= seen) return '';
      const message = (await (await request.get(`${MAIL}/message/${id}`)).json()) as Mail;
      if (message.Subject !== subject) return '';
      const href = message.HTML.match(/href="([^"]*\/auth\/confirm[^"]*)"/)?.[1]?.replaceAll('&amp;', '&');
      if (!href) return '';
      const url = new URL(href);
      return (link = url.pathname + url.search);
    })
    .toMatch(/^\/auth\/confirm\?token_hash=/);
  return link;
}

export const CONFIRM = 'Підтвердіть пошту — Разом';
export const RECOVERY = 'Відновлення пароля — Разом';

export async function confirm(page: Page, password = PASSWORD) {
  await page.getByLabel('Пароль', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Підтвердити', exact: true }).click();
}

/** Форма реєстрації → лист → кнопка підтвердження. Лишає людину на заповненні профілю. */
export async function signUp(page: Page, email: string, returnTo = '/') {
  const address = `/register?returnTo=${encodeURIComponent(returnTo)}`;
  // Уже відкрите вікно реєстрації не перезавантажуємо: інакше зникне сторінка під ним.
  if (!page.url().endsWith(address)) await page.goto(address);
  const seen = (await mails(page.request, email)).length;
  await page.getByLabel('Електронна пошта').fill(email);
  await page.getByLabel('Пароль', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Зареєструватися', exact: true }).click();
  await page.goto(await linkFor(page.request, email, CONFIRM, seen));
  await confirm(page);
}

export async function register(page: Page, name: string, email: string, returnTo = '/') {
  await signUp(page, email, returnTo);
  // Профіль: імʼя, населений пункт зі списку з підтвердженням і згода.
  await page.getByLabel('Ваше імʼя').fill(name);
  await page.getByRole('option', { name: /Рівне.*Рівненська/ }).click();
  await page.getByRole('button', { name: 'Підтвердити', exact: true }).click();
  await page.getByLabel(/Приймаю умови/).check();
  await page.getByRole('button', { name: 'Зберегти й продовжити' }).click();
  await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible();
}
