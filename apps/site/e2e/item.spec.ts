import { expect, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

test('an item page shows its score breakdown', async ({ page }) => {
  await page.goto('/plugin/gh.example-org.plugins.code-review/');
  const breakdown = page.getByRole('region', { name: 'Score 76.1 of 100, rubric 3.0.0' });
  await expect(breakdown).toBeVisible();
  // A header row and one row per signal of the plugin rubric.
  await expect(breakdown.getByRole('row')).toHaveCount(15);
  await expect(breakdown.getByRole('rowheader', { name: 'Last push' })).toBeVisible();
  await expect(breakdown.getByRole('rowheader', { name: 'Safety flags' })).toBeVisible();
});

test('a signal that an empty item gets no points for names the gate signal it lacks', async ({ page }) => {
  await page.goto('/skill/gh.quiet-coder.brainstorm-skill.brainstorm/');
  const breakdown = page.getByRole('region', { name: 'Score 58.6 of 100, rubric 3.3.0' });
  const tokens = breakdown
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: 'Body tokens (estimate)' }) });
  await expect(tokens).toContainText('Body lines');
});

test('a related item links to its page, and an item without a shared tag has no related section', async ({ page }) => {
  await page.goto('/plugin/gh.example-org.plugins.code-review/');
  await page.getByRole('region', { name: 'Related items' }).getByRole('link', { name: 'sql-review' }).click();
  await expect(page).toHaveURL(/\/skill\/gh\.example-org\.skills\.sql-review\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'sql-review' })).toBeVisible();

  await page.goto('/plugin/gh.nightly-build.ci-helper/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Related items' })).toHaveCount(0);
});

test('a skill rated at a new commit shows its changes, the flagged added line and the pinned install for the chosen agent', async ({
  page,
}) => {
  await page.goto('/skill/gh.example-org.skills.sql-review/');
  const changes = page.getByRole('region', { name: 'Since the last rating' });
  await expect(changes).toContainText('Compared with commit fedcba9.');
  await expect(changes).toContainText('First-time authors who changed the instructions: 1');
  await expect(changes.getByRole('listitem').filter({ hasText: 'SKILL.md' })).toContainText('Line 14:');
  await expect(page.getByRole('complementary', { name: 'Facts' })).toContainText('Rated commit0123456');
  await expect(
    page.getByText(
      'npx skills add example-org/skills@0123456789abcdef0123456789abcdef01234567 --skill sql-review -a claude-code',
    ),
  ).toBeVisible();
  await hydrated(page);
  await page.getByRole('group', { name: 'Agent' }).getByRole('button', { name: 'ChatGPT (Codex)' }).click();
  await expect(
    page.getByText(
      'npx skills add example-org/skills@0123456789abcdef0123456789abcdef01234567 --skill sql-review -a codex',
    ),
  ).toBeVisible();

  await page.goto('/skill/gh.example-org.skills.pdf-forms/');
  await expect(page.getByRole('heading', { level: 1, name: 'pdf-forms' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Since the last rating' })).toHaveCount(0);
});

test('on an item page the link to its kind list is not marked as the current page', async ({ page }) => {
  await page.goto('/plugin/gh.example-org.plugins.code-review/');
  const plugins = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Plugins', exact: true });
  await expect(plugins).toBeVisible();
  await expect(plugins).not.toHaveAttribute('aria-current');
});

test('shows skills.sh install facts only on matched skills and never on unmatched skills or plugins', async ({
  page,
}) => {
  await page.goto('/skill/gh.example-org.skills.pdf-forms/');
  const facts = page.getByRole('complementary', { name: 'Facts' });
  await expect(facts).toContainText('Installs (skills.sh)');
  await expect(facts).toContainText('124,500');
  await expect(facts).toContainText('Trending 24h (skills.sh)');
  await expect(facts).toContainText('3,420');
  await expect(facts).toContainText('Hot 24h (skills.sh)');
  await expect(facts).toContainText('+85');

  await page.goto('/skill/gh.example-org.skills.sql-review/');
  await expect(page.getByRole('complementary', { name: 'Facts' })).not.toContainText('Installs (skills.sh)');

  await page.goto('/plugin/gh.example-org.plugins.code-review/');
  await expect(page.getByRole('complementary', { name: 'Facts' })).not.toContainText('Installs (skills.sh)');
});

test.describe('retired category paths return not found', () => {
  for (const path of [
    '/catalog/',
    '/marketplace/',
    '/agent/',
    '/hook/',
    '/output-style/',
    '/mcp-server/',
    '/catalog/gh.example-org.plugins/',
  ])
    test(`${path} shows the not-found page`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    });
});
