import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { devices, expect, test, type Page } from '@playwright/test';
import { admin, removeUserFiles, sql } from '../supabase/tests/integration/helpers';
import { register } from './helpers';

const run = randomUUID().slice(0, 8);
const email = (who: string) => `ev-${run}-${who}@example.test`;
const title = `Шахи в бібліотеці ${run}`;
const day = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);

test.afterAll(async () => {
  for (const id of sql(`select id from auth.users where email like 'ev-${run}-%'`).split('\n').filter(Boolean)) {
    await removeUserFiles(id);
    await admin.auth.admin.deleteUser(id);
  }
});

async function accessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
}

test('три людини: створення з фото, запис, гонка за місце, редагування, скарга, блокування, скасування', async ({ browser }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  const open = async (options = {}) => {
    const page = await (await browser.newContext({ locale: 'uk-UA', timezoneId: 'Europe/Kyiv', ...options })).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    return page;
  };
  const owner = await open();
  const phone = await open({ ...devices['Pixel 7'] });
  const third = await open();

  await register(owner, 'Анна', email('a'), '/events/new');
  await owner.getByLabel('Назва зустрічі').fill(title);
  await owner.getByLabel('Категорія').selectOption('games');
  await owner.locator('input[type=file]').setInputFiles('design/reference/community.png');
  await expect(owner.getByAltText('Обране фото зустрічі')).toBeVisible();
  await owner.getByLabel('Дата').fill(day);
  await owner.getByLabel('Місце (громадське, не домашня адреса)').fill('Бібліотека');
  await owner.getByLabel('Опис').fill('Граємо в шахи та знайомимось.');
  await owner.getByLabel('Кількість місць (разом з вами)').fill('2');
  await owner.getByRole('button', { name: 'Створити зустріч' }).click();
  await owner.getByRole('button', { name: 'Так, опублікувати' }).click();
  await expect(owner.getByRole('button', { name: 'Ви організатор' })).toBeVisible();
  const url = new URL(owner.url()).pathname;
  const id = url.split('/').pop()!;

  // Фото перекодоване в JPEG без EXIF у власній теці.
  const [cover, type] = sql(`select e.cover_path, o.metadata->>'mimetype' from public.events e join storage.objects o on o.name=e.cover_path where e.id='${id}'`).split('|');
  expect(cover).toMatch(new RegExp(`^[0-9a-f-]{36}/${id}/[0-9a-f-]{36}\\.jpg$`));
  expect(type).toBe('image/jpeg');

  // Телефон: гість знаходить зустріч, реєструється, повертається без автоматичного запису.
  await phone.goto(`/?q=${run}`);
  await expect(phone.getByRole('heading', { name: title })).toBeVisible();
  await expect(phone.locator('.event img')).toHaveJSProperty('complete', true);
  await phone.getByRole('heading', { name: title }).getByRole('link').click();
  await phone.getByRole('dialog').getByRole('link', { name: 'Приєднатися' }).click();
  await expect(phone).toHaveURL(/\/register\?/);
  await register(phone, 'Богдан', email('b'), url);
  expect(sql(`select participant_count from public.events where id='${id}'`)).toBe('1');
  await register(third, 'Віра', email('c'), url);
  // Повернення туди, звідки почали: вікно зустрічі поверх відфільтрованого каталогу.
  await expect(phone).toHaveURL(url);
  const sheet = phone.getByRole('dialog', { name: title });
  await expect(sheet.getByRole('button', { name: 'Підтвердити участь' })).toBeVisible();
  await accessible(phone);
  // Далі перевіряємо окрему сторінку за прямим посиланням.
  await phone.goto('/saved');
  await phone.goto(url);

  // Останнє місце: двоє підтверджують одночасно.
  const confirm = [phone, third].map((p) => p.getByRole('button', { name: 'Підтвердити участь' }));
  // Спершу обидві сторінки мають показати вільне місце, інакше це вже не гонка.
  for (const button of confirm) await expect(button).toBeEnabled();
  await Promise.all(confirm.map((button) => button.click()));
  await expect
    .poll(() => sql(`select participant_count from public.events where id='${id}'`))
    .toBe('2');
  await phone.reload();
  await third.reload();
  const phoneWon = sql(`select count(*) from public.event_participants p join auth.users u on u.id=p.user_id where p.event_id='${id}' and u.email='${email('b')}'`) === '1';
  const [winner, loser] = phoneWon ? [phone, third] : [third, phone];
  await expect(winner.getByRole('button', { name: '✓ Ви учасник' })).toBeVisible();
  await expect(loser.getByRole('button', { name: 'Місць немає' })).toBeVisible();

  // Відмова звільняє місце; інший записується.
  await winner.getByRole('button', { name: 'Скасувати участь' }).click();
  await winner.getByRole('button', { name: 'Так, скасувати участь' }).click();
  await expect(winner.getByRole('button', { name: 'Підтвердити участь' })).toBeVisible();
  await loser.reload();
  await loser.getByRole('button', { name: 'Підтвердити участь' }).click();
  await expect(loser.getByRole('button', { name: '✓ Ви учасник' })).toBeVisible();
  await loser.goto('/my-events');
  await expect(loser.getByRole('heading', { name: title })).toBeVisible();

  // Організатор бачить учасника; місце вже не змінити, назву можна.
  await owner.reload();
  await expect(owner.getByRole('listitem').filter({ hasText: phoneWon ? 'Віра' : 'Богдан' })).toBeVisible();
  await owner.getByRole('link', { name: 'Редагувати' }).click();
  await expect(owner.getByLabel('Місце (громадське, не домашня адреса)')).toHaveAttribute('readonly');
  await accessible(owner);
  await owner.getByLabel('Назва зустрічі').fill(`${title} (оновлено)`);
  // Додаткове місце: нижче перевіряємо, що відмова після блокування не через переповнення.
  await owner.getByLabel('Кількість місць (разом з вами)').fill('3');
  await owner.getByRole('button', { name: 'Зберегти зміни' }).click();
  await expect(owner.getByRole('heading', { name: `${title} (оновлено)` })).toBeVisible();

  // Збережені, скарга, блокування.
  await winner.goto(url);
  await winner.getByRole('button', { name: '♡ Зберегти' }).click();
  await expect(winner.getByRole('button', { name: '♥ Збережено' })).toBeVisible();
  await winner.reload();
  await expect(winner.getByRole('button', { name: '♥ Збережено' })).toBeVisible();
  await winner.getByRole('button', { name: 'Поскаржитися' }).click();
  await winner.getByRole('button', { name: 'Надіслати скаргу' }).click();
  await expect(winner.getByText('Дякуємо, скаргу отримано')).toBeVisible();
  await winner.getByRole('button', { name: 'Заблокувати організатора' }).click();
  await winner.getByRole('button', { name: 'Так, заблокувати' }).click();
  await winner.goto(`/?q=${run}`);
  await expect(winner.locator('.count')).toHaveText('0 подій');
  await winner.goto(url);
  await winner.getByRole('button', { name: 'Підтвердити участь' }).click();
  await expect(winner.getByText('Ця зустріч більше недоступна для такої дії.')).toBeVisible();
  await winner.goto('/profile');
  await winner.getByRole('button', { name: 'Розблокувати' }).click();
  await winner.goto(`/?q=${run}`);
  await expect(winner.locator('.count')).toHaveText('1 подія');

  // Скасування.
  await owner.getByRole('button', { name: 'Скасувати зустріч' }).click();
  await owner.getByRole('button', { name: 'Так, скасувати зустріч' }).click();
  await expect(owner.getByText('Організатор скасував цю зустріч.')).toBeVisible();
  await loser.reload();
  await expect(loser.getByRole('heading', { name: new RegExp(run) })).toHaveCount(0);
  await loser.getByRole('button', { name: 'Скасовані' }).click();
  await expect(loser.getByRole('heading', { name: new RegExp(run) })).toBeVisible();
  expect(errors).toEqual([]);
});

test('невдале завантаження фото лишає чернетку, яку можна опублікувати без фото', async ({ page }) => {
  await register(page, 'Галя', email('d'), '/events/new');
  await page.route('**/storage/v1/object/event-covers/**', (route) => route.abort());
  await page.getByLabel('Назва зустрічі').fill(`Чернетка ${run}`);
  await page.locator('input[type=file]').setInputFiles('design/reference/community.png');
  await expect(page.getByAltText('Обране фото зустрічі')).toBeVisible();
  await page.getByLabel('Дата').fill(day);
  await page.getByLabel('Місце (громадське, не домашня адреса)').fill('Парк');
  await page.getByLabel('Опис').fill('Перевіряємо, що чернетка не губиться.');
  await page.getByRole('button', { name: 'Створити зустріч' }).click();
  await page.getByRole('button', { name: 'Так, опублікувати' }).click();
  await expect(page.getByText('Введене збережено як чернетку.')).toBeVisible();
  const status = () => sql(`select status, count(*) over () from public.events where title='Чернетка ${run}'`);
  expect(status()).toBe('draft|1');
  await page.getByRole('button', { name: 'Опублікувати без фото' }).click();
  await expect(page.getByRole('button', { name: 'Ви організатор' })).toBeVisible();
  expect(status()).toBe('published|1');
});
