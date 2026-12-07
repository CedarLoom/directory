import { expect, test } from '@playwright/test';

test('an item page shows its score breakdown', async ({ page }) => {
  await page.goto('/plugin/gh.example-org.plugins.code-review/');
  const breakdown = page.getByRole('region', { name: 'Score 87.6 of 100, rubric 1.1.0' });
  await expect(breakdown).toBeVisible();
  // A header row and one row per signal of the plugin rubric.
  await expect(breakdown.getByRole('row')).toHaveCount(11);
  await expect(breakdown.getByRole('rowheader', { name: 'Last push' })).toBeVisible();
  await expect(breakdown.getByRole('rowheader', { name: 'Safety flags' })).toBeVisible();
});

test('a signal that an empty item gets no points for names the gate signal it lacks', async ({ page }) => {
  await page.goto('/skill/gh.quiet-coder.brainstorm-skill.brainstorm/');
  const breakdown = page.getByRole('region', { name: 'Score 53 of 100, rubric 1.1.0' });
  const tokens = breakdown
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: 'Body tokens (estimate)' }) });
  await expect(tokens).toContainText('Body lines');
});

test('on an item page the link to its kind list is not marked as the current page', async ({ page }) => {
  await page.goto('/plugin/gh.example-org.plugins.code-review/');
  const plugins = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Plugins', exact: true });
  await expect(plugins).toBeVisible();
  await expect(plugins).not.toHaveAttribute('aria-current');
});

test.describe('retired category paths return not found', () => {
  for (const path of [
    '/catalog/',
    '/marketplace/',
    '/agent/',
    '/hook/',
    '/output-style/',
    '/catalog/gh.example-org.plugins/',
  ])
    test(`${path} shows the not-found page`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    });
});
