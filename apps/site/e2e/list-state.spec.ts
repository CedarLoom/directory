import { expect, type Page, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

async function openList(page: Page, url = '/plugin/'): Promise<void> {
  await page.goto(url);
  await hydrated(page);
}

async function reload(page: Page): Promise<void> {
  await page.reload();
  await hydrated(page);
}

function sortSelect(page: Page) {
  return page.getByLabel('Sort by');
}

function cards(page: Page) {
  return page.getByRole('list', { name: 'Items' }).getByRole('listitem');
}

async function expectState(shown: Page): Promise<void> {
  await expect(shown.getByRole('status')).toHaveText('1 of 3 items');
  await expect(shown.getByLabel('Search names, owners, tags and summaries')).toHaveValue('review');
  await expect(sortSelect(shown)).toHaveValue('name.asc');
  await expect(cards(shown).first()).toContainText('code-review');
}

test('a filter and a sort survive a reload and a copied URL', async ({ page, browser }) => {
  await openList(page);
  await page.locator('summary', { hasText: 'Filters' }).click();
  await page.getByLabel('Search names, owners, tags and summaries').fill('review');
  await sortSelect(page).selectOption('name.asc');

  await expectState(page);
  await reload(page);
  await expectState(page);

  const copied = await browser.newPage();
  await openList(copied, page.url());
  await expectState(copied);
});

async function expectStarFilters(page: Page): Promise<void> {
  await expect(page.getByRole('status')).toHaveText('1 of 3 items');
  await expect(page.getByLabel('Stars from')).toHaveValue('100');
  await expect(page.getByLabel('Stars to')).toHaveValue('1000');
  await expect(page.getByLabel('Stars gained in 30 days, at least')).toHaveValue('10');
}

async function expectSortSurvivesReload(page: Page, sort: string): Promise<void> {
  await sortSelect(page).selectOption(sort);
  await expect.poll(() => new URL(page.url()).searchParams.get('sort')).toBe(sort);
  await reload(page);
  await expectStarFilters(page);
  await expect(sortSelect(page)).toHaveValue(sort);
}

test('the star range filter, the minimum gain filter and the sorts by stars and by stars +30d survive a reload', async ({
  page,
}) => {
  await openList(page);
  await page.locator('summary', { hasText: 'Filters' }).click();
  await page.getByLabel('Stars from').fill('100');
  await page.getByLabel('Stars to').fill('1000');
  await page.getByLabel('Stars gained in 30 days, at least').fill('10');
  await expectStarFilters(page);
  await expectSortSurvivesReload(page, 'stars.asc');
  await expectSortSurvivesReload(page, 'starsGained30d.desc');
});

test('the pointer on an item name reaches an element that titles it with the whole name', async ({ page }) => {
  await openList(page);
  await expect(page.getByRole('link', { name: 'release-notes', exact: true })).toBeVisible();
  const box = await page.getByText('release-notes', { exact: true }).boundingBox();
  if (box === null) throw new Error('the item name is not shown');
  const title = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest('[title]')?.getAttribute('title'),
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(title).toBe('release-notes');
});

test('typing in the search field keeps every character and the caret', async ({ page }) => {
  await openList(page);
  await page.locator('summary', { hasText: 'Filters' }).click();
  const search = page.getByLabel('Search names, owners, tags and summaries');
  await search.pressSequentially('rw');
  await search.press('ArrowLeft');
  await search.pressSequentially('evie');
  await expect(search).toHaveValue('review');
  expect(await search.evaluate((field: HTMLInputElement) => field.selectionStart)).toBe(5);
  await expect(page.getByRole('status')).toHaveText('1 of 3 items');
});

test('a tag from the address that no item has stays selected', async ({ page }) => {
  await openList(page, '/plugin/?tag=gone');
  await page.locator('summary', { hasText: 'Filters' }).click();
  await expect(page.getByLabel('Category tag')).toHaveValue('gone');
  await expect(page.getByRole('status')).toHaveText('0 of 3 items');
});

test('text that is not a number marks a bound invalid and keeps the bound', async ({ page }) => {
  await openList(page);
  await page.locator('summary', { hasText: 'Filters' }).click();
  const from = page.getByLabel('Stars from');
  await from.fill('100');
  await expect(page).toHaveURL(/starsMin=100/);
  await from.pressSequentially('e');
  await expect(from).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/starsMin=100/);
});
