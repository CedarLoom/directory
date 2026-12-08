import { expect, test } from '@playwright/test';
import { expectNoAxeViolations, hydrated } from './site-pages.ts';

test('graph nodes take focus and open the matching view on Enter', async ({ page }) => {
  await page.goto('/graph/');
  await hydrated(page);
  await page.getByRole('link', { name: 'review, items: 3' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('combobox', { name: 'Tag' })).toHaveValue('review');

  await page.getByRole('link', { name: 'code-review, Plugin' }).first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: 'Marketplace gh.example-org.plugins' }).last()).toBeVisible();

  await page.getByRole('link', { name: 'code-review, Plugin' }).first().focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/plugin\/gh\.example-org\.plugins\.code-review\/$/);
});

for (const view of [
  'view=network&tag=review',
  'view=matrix&tag=review',
  'view=ego&node=plugin%2Fgh.example-org.plugins.code-review&hops=2',
]) {
  test(`the graph view ${view} passes axe`, async ({ page }) => {
    await page.goto(`/graph/?${view}`);
    await hydrated(page);
    await expectNoAxeViolations(page);
  });
}
