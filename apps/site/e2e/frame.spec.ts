import { expect, type Page, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

const lightPage = 'rgb(255, 255, 255)';

function pageColor(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

for (const [system, chosen] of [
  ['light', 'dark'],
  ['dark', 'light'],
] as const) {
  test(`on a ${system} system the theme toggle switches to ${chosen} colors and keeps the choice`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: system });
    await page.goto('/');
    await hydrated(page);
    const before = await pageColor(page);
    const toggle = page.getByRole('button', { name: 'Dark theme' });
    await expect(toggle).toHaveAttribute('aria-pressed', String(system === 'dark'));

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', String(chosen === 'dark'));
    const after = await pageColor(page);
    expect(after).not.toBe(before);
    expect(after === lightPage).toBe(chosen === 'light');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(chosen);

    await page.reload();
    await hydrated(page);
    expect(await pageColor(page)).toBe(after);
  });
}

test('the phone menu keeps the focus inside and closes on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await hydrated(page);
  const menuButton = page.getByRole('button', { name: 'Menu' });
  await menuButton.click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Method' })).toBeVisible();

  const focusInside = () => menu.evaluate((dialog) => dialog.contains(document.activeElement));
  await menu.getByRole('link').last().focus();
  await page.keyboard.press('Tab');
  expect(await focusInside()).toBe(true);
  await menu.getByRole('button', { name: 'Close menu' }).focus();
  await page.keyboard.press('Shift+Tab');
  expect(await focusInside()).toBe(true);

  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(menuButton).toBeFocused();
});

test('on a phone an item page shows its install commands before its facts', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/plugin/gh.example-org.plugins.code-review/');
  const install = await page.getByRole('heading', { level: 2, name: 'Install', exact: true }).boundingBox();
  const facts = await page.getByRole('complementary', { name: 'Facts' }).boundingBox();
  expect(install?.y).toBeLessThan(facts?.y ?? 0);
});

test('the phone menu closes when the window widens and hands the focus to the sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/');
  await hydrated(page);
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 800 });
  await expect(menu).toBeHidden();
  await expect(page.locator('body')).not.toHaveCSS('overflow', 'hidden');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Overview' })).toBeFocused();
});
