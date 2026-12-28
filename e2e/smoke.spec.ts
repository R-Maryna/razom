import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('головна відкривається без помилок, порушень axe та горизонтальної прокрутки', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Життя цікавіше разом.');
  await expect(page.getByRole('status')).toContainText('завантажено: 6');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  expect(errors).toEqual([]);
});

test('навігація, пряме посилання та 404', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Збережені' }).click();
  await expect(page).toHaveURL('/saved');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Збережені зустрічі');

  await page.goto('/events/demo-1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Деталі зустрічі');

  await page.goto('/nemaie');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Сторінку не знайдено');
});

test('посилання пропуску працює з клавіатури', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Перейти до вмісту' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});
