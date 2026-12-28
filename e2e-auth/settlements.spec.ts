import { mkdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Гість на справжньому довіднику локальної бази (npm run db:settlements).
const shots = process.env.SHOTS_DIR;
if (shots) mkdirSync(shots, { recursive: true });

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  const problems = await page.evaluate(() => {
    const root = document.documentElement;
    const dialog = document.querySelector('dialog[open]')!;
    const found = [...dialog.querySelectorAll<HTMLElement>('button, input, [role=option]')]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 43.5 || r.height < 43.5)
      .map(({ el }) => `малий: ${el.textContent}`);
    for (const el of [root, dialog, ...dialog.querySelectorAll('.place-results')]) {
      if (el.scrollWidth > el.clientWidth) found.push(`горизонтальна прокрутка ${el.className}`);
    }
    return found;
  });
  expect(problems).toEqual([]);
}

// 720×450 відповідає 1440×900 із масштабом 200%.
for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1440, 900], [720, 450]] as const) {
  for (const big of [false, true]) {
    test(`вікно пошуку ${width}px${big ? ' «Аа»' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      if (big) await page.addInitScript(() => localStorage.setItem('razom.bigText', 'true'));
      await page.goto('/');
      const trigger = page.getByRole('button', { name: /^Населений пункт/ });
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'Оберіть населений пункт' });
      const search = dialog.getByRole('combobox');
      await expect(search).toBeFocused();
      await expect(dialog.getByRole('option')).toHaveCount(4);
      await audit(page);
      if (shots && !big) await page.screenshot({ path: `${shots}/start-${width}.png` });

      await search.fill('Рівне');
      await expect(dialog.getByRole('option')).toHaveCount(15);
      await expect(dialog.getByRole('option').first()).toContainText('Місто · Рівненська область');
      // Стрілка вгору веде на останній: він має прокрутитися в зону видимості над кнопкою.
      await search.press('ArrowUp');
      await expect(dialog.getByRole('option').last()).toBeInViewport();
      await search.press('Enter');
      await expect(dialog.getByRole('button', { name: 'Підтвердити' })).toBeInViewport({ ratio: 1 });
      await audit(page);
      if (shots) await page.screenshot({ path: `${shots}/results-${width}${big ? '-aa' : ''}.png` });

      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(page).toHaveURL('/');
      await expect(trigger).toBeFocused();
    });
  }
}

test('дуже довга назва переноситься; вибір зберігається як код у адресі', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await page.getByRole('button', { name: /^Населений пункт/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox').fill('Першотравневе');
  await expect(dialog.getByRole('option').first()).toBeVisible();
  await dialog.getByRole('combobox').fill('Микільське-на-Дніпрі');
  await dialog.getByRole('option').first().click();
  await audit(page);
  await dialog.getByRole('button', { name: 'Підтвердити' }).click();
  await expect(page).toHaveURL(/\?place=UA\d{17}$/);
  await expect(page.getByRole('heading', { name: '«Разом» ще не запущено тут' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Зустрічі · Микільське/ })).toBeVisible();
});
