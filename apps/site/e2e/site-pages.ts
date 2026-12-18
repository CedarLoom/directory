import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** One page of each route, and a path the site does not have. */
export const sitePages = [
  '/',
  '/skill/',
  '/plugin/',
  '/extension/',
  '/skill/gh.example-org.skills.pdf-forms/',
  '/plugin/gh.example-org.plugins.code-review/',
  '/extension/gh.example-org.usage-panel/',
  '/method/',
  '/for-agents/',
  '/check/',
  '/no-such-page/',
];

/** Waits until React has hydrated the page, so a click or a keystroke reaches its handler. */
export async function hydrated(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const main = document.querySelector('main');
    return main !== null && Object.keys(main).some((key) => key.startsWith('__reactFiber'));
  });
}

export async function expectNoAxeViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
}

/**
 * Collects what a page must never do, break its Content-Security-Policy or log an error, and the path of each data
 * file it requests; a request for data from anywhere but the site's own published files is a problem.
 */
export async function watch(page: Page): Promise<{ readonly problems: string[]; readonly data: string[] }> {
  // Not every engine logs a policy violation; the listener turns each one into a console error.
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`policy violation: ${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  const problems: string[] = [];
  const data: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('request', (request) => {
    const type = request.resourceType();
    const url = new URL(request.url());
    if (type !== 'fetch' && type !== 'xhr' && !url.pathname.endsWith('.json')) return;
    // A preloaded file that the page then fetches counts once.
    if (url.origin === new URL(page.url()).origin && url.pathname.startsWith('/data/')) {
      if (!data.includes(url.pathname)) data.push(url.pathname);
    } else problems.push(`data request: ${request.url()}`);
  });
  return { problems, data };
}
