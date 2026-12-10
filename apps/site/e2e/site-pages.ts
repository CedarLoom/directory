import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** One page of each route, and a path the site does not have. */
export const sitePages = [
  '/',
  '/skill/',
  '/plugin/',
  '/mcp-server/',
  '/skill/gh.example-org.skills.pdf-forms/',
  '/plugin/gh.example-org.plugins.code-review/',
  '/mcp-server/io.github.example-org.weather/',
  '/method/',
  '/for-agents/',
  '/check/',
  '/privacy/',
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
 * Collects what a page must never do: break its Content-Security-Policy, log an error, request data at runtime or touch
 * web storage or cookies.
 */
export async function watch(page: Page): Promise<{ readonly problems: string[] }> {
  // Not every engine logs a policy violation, and storage access logs nothing; each becomes a console error.
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`policy violation: ${event.violatedDirective} ${event.blockedURI}`);
    });
    // Any access is a failure, so the stand-ins only report it.
    for (const name of ['getItem', 'setItem', 'removeItem', 'clear', 'key'] as const) {
      Object.defineProperty(Storage.prototype, name, {
        value: () => {
          console.error(`storage access: Storage.${name}`);
          return null;
        },
      });
    }
    // The page itself removes sessionStorage, so its getter stays.
    for (const name of ['localStorage', 'indexedDB', 'caches', 'cookieStore']) {
      Object.defineProperty(window, name, {
        get: () => {
          console.error(`storage access: ${name}`);
          return undefined;
        },
      });
    }
    Object.defineProperty(Document.prototype, 'cookie', {
      get: () => {
        console.error('storage access: document.cookie read');
        return '';
      },
      set: () => {
        console.error('storage access: document.cookie write');
      },
    });
  });
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('request', (request) => {
    const type = request.resourceType();
    if (type === 'fetch' || type === 'xhr' || new URL(request.url()).pathname.endsWith('.json')) {
      problems.push(`data request: ${request.url()}`);
    }
  });
  return { problems };
}
