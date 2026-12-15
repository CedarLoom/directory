import { type Browser, expect, type Page, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

async function openList(page: Page, url = '/plugin/'): Promise<void> {
  await page.goto(url);
  await hydrated(page);
}

async function reload(page: Page): Promise<void> {
  await page.reload();
  await hydrated(page);
}

/** The list at a URL in a new page, showing the one item of four that the URL's filters keep. */
async function openCopiedOneOfFour(browser: Browser, url: string): Promise<Page> {
  const copied = await browser.newPage();
  await openList(copied, url);
  await expect(copied.getByRole('status')).toHaveText('1 of 4 items');
  return copied;
}

function sortSelect(page: Page) {
  return page.getByLabel('Sort by');
}

function cards(page: Page) {
  return page.getByRole('list', { name: 'Items' }).getByRole('listitem');
}

async function expectState(shown: Page): Promise<void> {
  await expect(shown.getByRole('status')).toHaveText('1 of 3 items');
  await expect(shown.getByLabel('Search names, repositories, tags and summaries')).toHaveValue('review');
  await expect(sortSelect(shown)).toHaveValue('name.asc');
  await expect(cards(shown).first()).toContainText('code-review');
}

test('a filter and a sort survive a reload and a copied URL', async ({ page, browser }) => {
  await openList(page);
  await page.getByLabel('Search names, repositories, tags and summaries').fill('review');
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
  const search = page.getByLabel('Search names, repositories, tags and summaries');
  await search.pressSequentially('rw');
  await search.press('ArrowLeft');
  await search.pressSequentially('evie');
  await expect(search).toHaveValue('review');
  expect(await search.evaluate((field: HTMLInputElement) => field.selectionStart)).toBe(5);
  await expect(page.getByRole('status')).toHaveText('1 of 3 items');
});

test('a tag from the address that no item has opens the filters with their count, and Clear filters clears it', async ({
  page,
}) => {
  await openList(page, '/plugin/?tag=gone');
  await expect(page.getByLabel('Tag', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Tag', { exact: true })).toHaveValue('gone');
  await expect(page.locator('summary', { hasText: 'Filters' })).toContainText('1 active');
  await expect(page.getByRole('status')).toHaveText('0 of 3 items');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('status')).toHaveText('3 of 3 items');
  await expect(page).not.toHaveURL(/tag=/);
  await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0);
});

test('text that is not a number marks a bound invalid, says which numbers it takes and keeps the bound', async ({
  page,
}) => {
  await openList(page);
  await page.locator('summary', { hasText: 'Filters' }).click();
  const from = page.getByLabel('Stars from');
  await from.fill('100');
  await expect(page).toHaveURL(/starsMin=100/);
  await from.pressSequentially('e');
  await expect(from).toHaveAttribute('aria-invalid', 'true');
  await expect(from).toHaveAccessibleDescription(/\S/);
  await expect(page).toHaveURL(/starsMin=100/);
});

test('the Skills board switcher filters All time, Trending and Hot, persists across reload and copied URL, and composes with search', async ({
  page,
  browser,
}) => {
  await openList(page, '/skill/');
  await expect(page.getByRole('status')).toHaveText('4 of 4 items');
  await expect(cards(page).first().locator('dl dt')).toHaveCount(5);

  const boards = page.getByRole('group', { name: 'Skill lists' });
  await boards.getByRole('button', { name: 'All time', exact: true }).click();
  await expect(sortSelect(page)).toHaveValue('installs.desc');
  await expect(cards(page).first().locator('dl dt')).toHaveCount(6);
  await expect(cards(page).first()).toContainText('124,500');

  await boards.getByRole('button', { name: 'Trending', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('3 of 4 items');
  await expect(sortSelect(page)).toHaveValue('installs24h.desc');
  await expect(cards(page).first()).toContainText('pdf-forms');
  await expect(cards(page).first().locator('dl dt')).toHaveCount(6);
  await expect(cards(page).first()).toContainText('3,420');

  await boards.getByRole('button', { name: 'Hot', exact: true }).click();
  await expect(sortSelect(page)).toHaveValue('hotRank.asc');
  await page.getByLabel('Search names, repositories, tags and summaries').fill('brainstorm');
  await expect(page.getByRole('status')).toHaveText('1 of 4 items');
  await expect(cards(page).first()).toContainText('brainstorm');
  await expect(cards(page).first().locator('dl dt')).toHaveCount(6);
  await expect(cards(page).first().locator('dl dd').last()).toHaveText('2');

  await sortSelect(page).selectOption('licenseClass.desc');
  await expect(cards(page).first().locator('dl dt')).toHaveCount(6);
  await sortSelect(page).selectOption('score.desc');
  await expect(cards(page).first().locator('dl dt')).toHaveCount(5);
  await sortSelect(page).selectOption('hotRank.asc');
  await expect(sortSelect(page)).toHaveValue('hotRank.asc');

  await reload(page);
  await expect(page.getByRole('status')).toHaveText('1 of 4 items');
  await expect(boards.getByRole('button', { name: 'Hot', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(sortSelect(page)).toHaveValue('hotRank.asc');

  const copied = await openCopiedOneOfFour(browser, page.url());
  await expect(
    copied.getByRole('group', { name: 'Skill lists' }).getByRole('button', { name: 'Hot', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await copied.close();
});

test('non-skill lists hide skill boards and sorts and ignore skill query parameters', async ({ page }) => {
  await openList(page, '/plugin/?board=hot&sort=installs.desc');
  await expect(page.getByRole('group', { name: 'Skill lists' })).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('3 of 3 items');
  await expect(sortSelect(page)).toHaveValue('score.desc');
});

test('pressed skill board button stays visually distinct from unpressed buttons under forced colors', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openList(page, '/skill/?board=trending&sort=installs24h.desc');
  const boards = page.getByRole('group', { name: 'Skill lists' });
  const pressed = await boards.getByRole('button', { name: 'Trending', exact: true }).evaluate((element) => ({
    borderWidth: getComputedStyle(element).borderTopWidth,
    fontWeight: getComputedStyle(element).fontWeight,
  }));
  const unpressed = await boards.getByRole('button', { name: 'All', exact: true }).evaluate((element) => ({
    borderWidth: getComputedStyle(element).borderTopWidth,
    fontWeight: getComputedStyle(element).fontWeight,
  }));
  expect(pressed.borderWidth).not.toBe(unpressed.borderWidth);
  expect(pressed.fontWeight).not.toBe(unpressed.fontWeight);
});

test('a category chosen with its count goes into the URL and comes back from it', async ({ page, browser }) => {
  await openList(page, '/skill/');
  await page.getByText('Filters', { exact: true }).click();
  const category = page.getByRole('group', { name: 'Category' });
  await expect(category.getByRole('checkbox')).toHaveCount(2);
  await category.getByLabel('Code quality (1)').check();
  await expect(page.getByRole('status')).toHaveText('1 of 4 items');
  await expect.poll(() => new URL(page.url()).searchParams.get('category')).toBe('["code-quality"]');

  const copied = await openCopiedOneOfFour(browser, page.url());
  await expect(copied.getByRole('group', { name: 'Category' }).getByLabel('Code quality (1)')).toBeChecked();
  await copied.close();
});
