import { expect, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

test('a search from the front page opens the chosen kind filtered by the text', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  const search = page.getByRole('search');
  await search.getByLabel('Search names, repositories, tags and summaries').fill('review');
  await search.getByLabel('In').selectOption('Plugins');
  await search.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/\/plugin\/\?q=review$/);
  await expect(page.getByRole('status')).toHaveText('1 of 3 items');
  await expect(page.getByRole('list', { name: 'Items' }).getByRole('listitem')).toContainText(['code-review']);
});

test("a card's tag opens its kind's list filtered by that tag", async ({ page }) => {
  await page.goto('/plugin/');
  await hydrated(page);
  await page.getByRole('list', { name: 'Items' }).getByRole('link', { name: 'review', exact: true }).click();
  await expect(page).toHaveURL(/\/plugin\/\?tag=review$/);
  await expect(page.getByRole('status')).toHaveText('1 of 3 items');
});

test('the sidebar links the data for agents', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Data for agents' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Data for agents' })).toBeVisible();
});
