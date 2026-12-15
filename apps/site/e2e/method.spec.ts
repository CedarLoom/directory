import { expect, test } from '@playwright/test';

test('the method page audit section shows the latest audit pass date, item count and batch cost', async ({ page }) => {
  await page.goto('/method/');
  const section = page.getByRole('region', { name: 'Prompt audit, model-judged' });
  await expect(section).toContainText('November 15, 2026');
  await expect(section).toContainText('1,479 items');
  await expect(section).toContainText('$1.13 at batch API prices');
});
