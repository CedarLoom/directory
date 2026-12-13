import { expect, test } from '@playwright/test';
import { hydrated } from './site-pages.ts';

// The column spans of the front page tiles in page order; a tile without rows is left out of the page.
const spans = ['12', '4', '4', '4', '8', '4', '4', '4', '4'];

for (const width of [1024, 1280, 1440]) {
  for (let count = 4; count <= 9; count++) {
    test(`every row of ${count} front page tiles ends at the grid's edge at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await hydrated(page);
      const gaps = await page.locator('.tiles').evaluate(
        (grid, shown) => {
          const tile = grid.querySelector('.tile');
          if (tile === null) throw new Error('the front page shows no tile');
          grid.replaceChildren(
            ...shown.map((span) => {
              const copy = tile.cloneNode(true);
              if (!(copy instanceof Element)) throw new Error('a tile copy is no element');
              copy.setAttribute('data-span', span);
              return copy;
            }),
          );
          const edge = grid.getBoundingClientRect().right;
          const rows = new Map<number, number>();
          for (const child of grid.children) {
            const box = child.getBoundingClientRect();
            const top = Math.round(box.top);
            rows.set(top, Math.max(rows.get(top) ?? 0, box.right));
          }
          return [...rows.values()].map((right) => Math.round(edge - right));
        },
        spans.slice(0, count),
      );
      expect(gaps).toEqual(gaps.map(() => 0));
    });
  }
}
