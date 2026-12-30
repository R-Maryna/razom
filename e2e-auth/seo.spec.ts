import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { cleanup, createEvent, createUser, sql } from '../supabase/tests/integration/helpers';
import { register } from './helpers';

const title = `Серверна зустріч ${randomUUID().slice(0, 8)}`;
const email = `seo-${randomUUID()}@example.test`;
let id: string;
test.beforeAll(async () => {
  id = await createEvent(await createUser({ name: 'Організатор SEO' }), { p_title: title });
});
test.afterAll(async () => {
  sql(`delete from auth.users where email='${email}'`);
  await cleanup();
});

test('перший HTML гостя містить зустріч і metadata без особистих даних', async ({ request }) => {
  const catalog = await (await request.get(`/?q=${encodeURIComponent(title)}`)).text();
  expect(catalog).toMatch(new RegExp(`<h3 class="event-title"><a[^>]*>${title}</a>`));
  expect(catalog).toContain('name="robots" content="noindex');

  const response = await request.get(`/events/${id}`);
  expect(response.status()).toBe(200);
  const html = await response.text();
  const head = html.slice(0, html.indexOf('</head>'));
  expect(html).toContain(`<h1>${title}</h1>`);
  expect(head).toContain(`<title>${title}, Рівне — Разом</title>`);
  expect(head.match(/<title>/g)).toHaveLength(1);
  expect(head).toContain(`<link rel="canonical" href="http://localhost:3000/events/${id}"/>`);
  expect(head).toContain('property="og:image"');
  expect(html).not.toContain('@example.test');

  expect(await (await request.get('/sitemap.xml')).text()).not.toContain(id);
  expect((await request.get('/robots.txt')).ok()).toBe(true);
});

test('без помилок гідрації; вікна над відфільтрованим каталогом не перезавантажують сторінку', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`/events/${id}`);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  let documents = 0;
  page.on('request', (r) => r.resourceType() === 'document' && documents++);
  await page.getByLabel('Що шукаєте?').fill(title);
  await page.getByRole('button', { name: 'Знайти' }).click();
  await expect(page.locator('.count')).toHaveText('1 подія');
  await page.getByRole('banner').getByRole('link', { name: 'Зареєструватися' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Увійти', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Вхід' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.count')).toHaveText('1 подія');
  await page.goBack();
  await expect(page.getByLabel('Що шукаєте?')).toHaveValue('');
  expect(documents).toBe(0);
  expect(errors).toEqual([]);
});

test('чернетка: гостю 404, власниця відкриває за прямим посиланням', async ({ page, request }) => {
  await register(page, 'Дарина', email);
  const draft = await createEvent(await createUser({ name: 'Тимчасовий' }), { p_title: 'Таємна чернетка' });
  sql(`update public.events set status='draft', owner_id=(select id from auth.users where email='${email}') where id='${draft}'`);

  const guest = await request.get(`/events/${draft}`);
  expect(guest.status()).toBe(404);
  expect(await guest.text()).not.toContain('Таємна чернетка');
  expect((await request.get(`/events/${randomUUID()}`)).status()).toBe(404);

  const own = await page.goto(`/events/${draft}`);
  expect(await own!.text()).not.toContain('Таємна чернетка');
  await expect(page.getByRole('heading', { level: 1, name: 'Таємна чернетка' })).toBeVisible();
});
