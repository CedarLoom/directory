import { expect, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

const pages = [
  { name: 'list', path: '/plugin/' },
  { name: 'item', path: '/plugin/gh.example-org.plugins.code-review/' },
  { name: 'method', path: '/method/' },
];

// The front page also at the narrowest phone width and in the dark scheme, the list also on a phone in the dark scheme.
const shots = [
  ...pages.flatMap(({ name, path }) => [390, 1280].map((width) => ({ name, path, width, scheme: 'light' as const }))),
  { name: 'list', path: '/plugin/', width: 390, scheme: 'dark' as const },
  { name: 'home', path: '/', width: 375, scheme: 'light' as const },
  { name: 'home', path: '/', width: 1280, scheme: 'light' as const },
  { name: 'home', path: '/', width: 1280, scheme: 'dark' as const },
];

for (const { name, path, width, scheme } of shots) {
  const shot = scheme === 'light' ? `${name}-${width}` : `${name}-${width}-${scheme}`;
  test(`${shot} looks as recorded @visual`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(path);
    await hydrated(page);
    await expect(page).toHaveScreenshot(`${shot}.png`, { fullPage: true });
  });
}
