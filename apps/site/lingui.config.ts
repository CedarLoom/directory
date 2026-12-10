import { defineConfig } from '@lingui/cli';

// Each page folder gets a catalog its route loads on demand; `messages` holds the text every page shares.
const pageFolders = ['agents', 'check', 'home', 'item', 'list', 'method'];

export default defineConfig({
  sourceLocale: 'en',
  locales: ['en'],
  catalogs: [
    ...pageFolders.map((folder) => ({
      path: `<rootDir>/src/locales/{locale}/${folder}`,
      include: [`<rootDir>/src/${folder}`],
    })),
    {
      path: '<rootDir>/src/locales/{locale}/messages',
      include: ['<rootDir>/src'],
      exclude: pageFolders.map((folder) => `<rootDir>/src/${folder}`),
    },
  ],
});
