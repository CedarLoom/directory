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
      // Coverage floors in percent, fixed by the handbook's Testing rules: 80, 70 for branches, or a package's lower floor until it reaches that.
      thresholds: {
        'packages/contracts/**': { lines: 80, branches: 70, functions: 80, statements: 80 },
        'packages/scoring/**': { lines: 80, branches: 70, functions: 80, statements: 80 },
        'apps/collector/**': { lines: 80, branches: 70, functions: 80, statements: 80 },
        'apps/site/**': { lines: 42, branches: 47, functions: 49, statements: 43 },
        'scripts/**': { lines: 76, branches: 70, functions: 80, statements: 78 },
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
