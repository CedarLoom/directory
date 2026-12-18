import { expect, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

const pages: readonly { name: string; path: string; ready?: string }[] = [
  { name: 'home', path: '/' },
  { name: 'list', path: '/plugin/' },
  { name: 'list-skill', path: '/skill/' },
  // A filter from the address opens the Filters panel, with the category choice and the counts.
  { name: 'list-filters', path: '/skill/?category=%5B%22code-quality%22%5D', ready: '1 of 4 items' },
  { name: 'item-plugin', path: '/plugin/gh.example-org.plugins.code-review/' },
  { name: 'item-skill', path: '/skill/gh.example-org.skills.pdf-forms/' },
  { name: 'method', path: '/method/' },
  { name: 'not-found', path: '/no-such-page/' },
];

// Every page on a phone and a desktop in both schemes, and the front page also at the narrowest phone width.
const shots = [
  ...pages.flatMap(({ name, path, ready }) =>
    [390, 1440].flatMap((width) =>
      (['light', 'dark'] as const).map((scheme) => ({ name, path, ready, width, scheme })),
    ),
  ),
  { name: 'home', path: '/', ready: undefined, width: 375, scheme: 'light' as const },
];

for (const { name, path, ready, width, scheme } of shots) {
  const shot = scheme === 'light' ? `${name}-${width}` : `${name}-${width}-${scheme}`;
  test(`${shot} looks as recorded @visual`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(path);
    await hydrated(page);
    // A list page waits, busy, for its rows.
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    // The prerendered list ignores the query until the router applies it.
    if (ready !== undefined) await expect(page.getByText(ready)).toBeVisible();
    await expect(page).toHaveScreenshot(`${shot}.png`, { fullPage: true });
  });
}
