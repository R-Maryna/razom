import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** axe, горизонтальна прокрутка та кнопки менші за 44×44 на поточному екрані. */
async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  const problems = await page.evaluate(() => {
    const root = document.documentElement;
    const scope = document.querySelector('dialog[open]') ?? document.body;
    const small = [...scope.querySelectorAll<HTMLElement>('button, .btn, a, select, input:not([type=checkbox]):not([type=file])')]
      // Обкладинка-посилання дублює «Деталі» й прихована від клавіатури.
      .filter((el) => el.getClientRects().length > 0 && el.tabIndex !== -1 && !el.matches('.skip-link'))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
      .map(({ el, r }) => `${el.className || el.tagName} «${el.textContent?.trim()}» ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (root.scrollWidth > root.clientWidth) small.push(`горизонтальна прокрутка ${root.scrollWidth - root.clientWidth}px`);
    return small;
  });
  expect(problems).toEqual([]);
}

const open = async (page: Page, path: string) => {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await expect(page.locator('.skeleton')).toHaveCount(0);
};

const screens = ['/', '/saved', '/my-events', '/my-events?preview=1', '/events/demo-3', '/events/new', '/events/new?preview=1', '/register', '/login'];

for (const big of [false, true]) {
  test(`доступність усіх екранів${big ? ' у режимі «Аа»' : ''}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    if (big) await page.addInitScript(() => localStorage.setItem('razom.bigText', 'true'));
    for (const path of screens) {
      await test.step(path, async () => {
        await open(page, path);
        await audit(page);
      });
    }
    expect(errors).toEqual([]);
  });
}

test('вікно деталей: фокус усередині, Escape повертає на картку', async ({ page }) => {
  await open(page, '/');
  const link = page.getByRole('link', { name: 'Деталі: Кава та нові знайомства' });
  await link.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Кава та нові знайомства' });
  await expect(dialog).toBeVisible();
  await audit(page);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest('dialog') ?? document.activeElement === document.body))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL('/');
  await expect(link).toBeFocused();
});

test('фільтри, «Назад» і 404', async ({ page }) => {
  await open(page, '/');
  await page.getByLabel('Що шукаєте?').fill('шахи');
  await page.getByRole('button', { name: 'Знайти' }).click();
  await expect(page.locator('.count')).toHaveText('1 подія');
  await page.goBack();
  await expect(page.locator('.count')).toHaveText('7 подій');
  await expect(page.getByLabel('Що шукаєте?')).toHaveValue('');
  await page.goto('/nemaie');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Сторінку не знайдено');
});

test('справжнє фото стискається й показується у прев’ю', async ({ page }) => {
  await open(page, '/events/new?preview=1');
  await page.locator('input[type=file]').setInputFiles('design/reference/community.png');
  const preview = page.getByAltText('Обране фото зустрічі');
  await expect(preview).toBeVisible();
  expect(await preview.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1000);
});

test('посилання пропуску працює з клавіатури', async ({ page }) => {
  await open(page, '/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Перейти до вмісту' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

for (const [width, height] of [[360, 800], [768, 1024], [1366, 768], [1920, 1080]] as const) {
  test(`без горизонтальної прокрутки на ${width}px`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'ширину задає сам тест');
    await page.setViewportSize({ width, height });
    for (const path of screens) {
      await open(page, path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    }
  });
}
