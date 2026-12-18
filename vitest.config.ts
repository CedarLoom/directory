import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tests are added with the code they cover, so a package may have none yet.
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      // The site's .tsx components run in the story and browser tests, outside this run.
      include: ['packages/*/src/**/*.ts', 'apps/*/src/**/*.ts', 'apps/*/scripts/**/*.ts', 'scripts/**/*.ts'],
      exclude: [
        '**/*.test.ts',
        '**/*.d.ts',
        '**/*.generated.ts',
        'apps/site/src/routeTree.gen.ts',
        // Only reads the brand files of the tokens package and writes the theme; CI checks its output against a fresh run.
        'apps/site/scripts/tokens.ts',
        // Only reads the catalogs and writes the ids; the typecheck fails on a message id it leaves out.
        'apps/site/scripts/message-ids.ts',
        // Only loads a catalog, which needs the Lingui Vite plugin; the build's prerender and the e2e tests run it.
        'apps/site/src/*/catalog.ts',
      ],
      // Coverage floors in percent, fixed by the handbook's Testing rules: 80, 70 for branches; a package below that has its measured value rounded down to a multiple of 5.
      thresholds: {
        'packages/contracts/**': { lines: 80, branches: 70, functions: 80, statements: 80 },
        'packages/scoring/**': { lines: 80, branches: 70, functions: 80, statements: 80 },
        'apps/collector/**': { lines: 80, branches: 70, functions: 80, statements: 80 },
        'apps/site/**': { lines: 60, branches: 55, functions: 65, statements: 55 },
        'scripts/**': { lines: 75, branches: 70, functions: 80, statements: 75 },
      },
      reporter: ['text-summary', 'json'],
    },
    projects: [
      {
        test: {
          name: 'node',
          environment: 'node',
          include: [
            'packages/*/src/**/*.test.ts',
            'apps/*/src/**/*.test.ts',
            'apps/*/scripts/**/*.test.ts',
            'scripts/**/*.test.ts',
          ],
        },
      },
    ],
  },
});
