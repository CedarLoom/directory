import { join } from 'node:path';
import { lingui } from '@lingui/vite-plugin';
import viteReact from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { flagSummaries } from '../scripts/flag-summaries.ts';
import { writeItemLinks } from '../scripts/item-links.ts';
import { listedData, skillInstalls } from '../scripts/listed-records.ts';
import { codeUses } from '../src/code-use.ts';

const { items, records } = listedData(join(import.meta.dirname, '../data/v1'));
// The item stories read each item's related items and plugin from the files the site build writes.
writeItemLinks(join(import.meta.dirname, '../data'), items, records);

// The site's own config adds TanStack Start, which builds a whole app; stories need React and the catalog only.
export default defineConfig({
  define: {
    'import.meta.env.FLAG_SUMMARIES': JSON.stringify(flagSummaries(records)),
    'import.meta.env.CODE_USES': JSON.stringify(codeUses(records)),
    'import.meta.env.SKILL_INSTALLS': JSON.stringify(skillInstalls(items)),
  },
  plugins: [
    viteReact(),
    lingui({ configPath: join(import.meta.dirname, '../lingui.config.ts'), failOnMissing: true, macroTransform: true }),
  ],
});
