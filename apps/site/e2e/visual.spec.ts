import { expect, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

const pages = [
  { name: 'home', path: '/' },
  { name: 'list', path: '/plugin/' },
  { name: 'item-catalog', path: '/catalog/gh.example-org.plugins/' },
  { name: 'item-plugin', path: '/plugin/gh.example-org.plugins.code-review/' },
  { name: 'item-skill', path: '/skill/gh.example-org.skills.pdf-forms/' },
  { name: 'item-agent', path: '/agent/gh.example-org.test-runner/' },
  { name: 'item-hook', path: '/hook/gh.guard-rails.block-secrets/' },
  { name: 'item-mcp-server', path: '/mcp-server/io.github.acme-labs.issue-tracker/' },
  { name: 'item-output-style', path: '/output-style/gh.example-org.terse/' },
  { name: 'method', path: '/method/' },
  { name: 'not-found', path: '/no-such-page/' },
];

// Every page on a phone and a desktop in both schemes, and the front page also at the narrowest phone width.
const shots = [
  ...pages.flatMap(({ name, path }) =>
    [390, 1440].flatMap((width) => (['light', 'dark'] as const).map((scheme) => ({ name, path, width, scheme }))),
  ),
  { name: 'home', path: '/', width: 375, scheme: 'light' as const },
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
