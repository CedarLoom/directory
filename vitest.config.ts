import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tests are added with the code they cover, so a package may have none yet.
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      // The site's .tsx components run in the story and browser tests, outside this run.
      include: ['packages/*/src/**/*.ts', 'apps/*/src/**/*.ts', 'apps/*/scripts/**/*.ts', 'scripts/**/*.ts'],
      exclude: ['**/*.test.ts', '**/*.d.ts', '**/*.generated.ts', 'apps/site/src/routeTree.gen.ts'],
      // Coverage floors in percent: each rises to the measured value, rounded down, and never falls.
      thresholds: {
        'packages/contracts/**': { lines: 97, branches: 89, functions: 94, statements: 96 },
        'packages/scoring/**': { lines: 100, branches: 92, functions: 100, statements: 97 },
        'apps/collector/**': { lines: 95, branches: 89, functions: 97, statements: 93 },
        'apps/site/**': { lines: 42, branches: 47, functions: 49, statements: 43 },
        'scripts/**': { lines: 66, branches: 61, functions: 86, statements: 68 },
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
