import { expect, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

// The list and one item page of each kind, at a phone and a desktop width, in both schemes.
const pages = [
  { name: 'list', path: '/plugin/' },
  { name: 'item-catalog', path: '/catalog/gh.example-org.plugins/' },
  { name: 'item-plugin', path: '/plugin/gh.example-org.plugins.code-review/' },
  { name: 'item-skill', path: '/skill/gh.example-org.skills.pdf-forms/' },
  { name: 'item-agent', path: '/agent/gh.example-org.test-runner/' },
  { name: 'item-hook', path: '/hook/gh.guard-rails.block-secrets/' },
  { name: 'item-mcp-server', path: '/mcp-server/io.github.acme-labs.issue-tracker/' },
  { name: 'item-output-style', path: '/output-style/gh.example-org.terse/' },
];

// The front page also at the narrowest phone width and in the dark scheme.
const shots = [
  ...pages.flatMap(({ name, path }) =>
    [390, 1280].flatMap((width) => (['light', 'dark'] as const).map((scheme) => ({ name, path, width, scheme }))),
  ),
  ...[390, 1280].map((width) => ({ name: 'method', path: '/method/', width, scheme: 'light' as const })),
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
