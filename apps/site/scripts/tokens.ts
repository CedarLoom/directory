import { mkdirSync, writeFileSync } from 'node:fs';
import { colorsTuple } from '@mantine/core';
import { z } from 'zod';

// The one place that pins the shared CedarLoom design files: raise it to take a newer version of them.
const brandCommit = '572e6497a41ebd70ef394feb05cbfade0c82f94a';
const brand = `https://raw.githubusercontent.com/CedarLoom/cedarloom/${brandCommit}/brand/`;
const root = new URL('../', import.meta.url);

const fonts = ['latin', 'latin-ext'].flatMap((subset) =>
  ['normal', 'italic'].map((style) => `albert-sans-${subset}-wght-${style}.woff2`),
);

/** The brand files the site serves as they are, by their path in the site; src/brand/tokens.css loads the fonts. */
const copies: Record<string, string> = {
  ...Object.fromEntries(fonts.map((font) => [`src/brand/fonts/${font}`, `fonts/${font}`])),
  'public/licenses/albert-sans-ofl.txt': 'fonts/OFL.txt',
};

async function fetchBrand(path: string): Promise<Uint8Array> {
  const response = await fetch(new URL(path, brand));
  if (!response.ok) throw new Error(`${path} at ${brandCommit}: HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

async function fetchText(path: string): Promise<string> {
  return new TextDecoder().decode(await fetchBrand(path));
}

function isGroup(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function token(tokens: unknown, path: string): unknown {
  let node = tokens;
  for (const key of path.split('.')) node = isGroup(node) ? node[key] : undefined;
  if (!isGroup(node) || node['$value'] === undefined)
    throw new Error(`brand/tokens.json at ${brandCommit}: no token ${path}`);
  return node['$value'];
}

const colorValue = z.union([
  z.string().regex(/^\{.+\}$/),
  z.object({ colorSpace: z.string(), components: z.array(z.number()), hex: z.string().optional() }),
]);

/** The custom property of tokens.css that holds a token of a shared group. */
function cssVar(tokens: unknown, path: string): string {
  token(tokens, path);
  return `var(--cl-${path.replaceAll('.', '-')})`;
}

/** A color token as CSS, through its aliases: its hex, else its oklch components. */
function color(tokens: unknown, path: string): string {
  const value = colorValue.parse(token(tokens, path));
  if (typeof value === 'string') return color(tokens, value.slice(1, -1));
  const { colorSpace, components, hex } = value;
  if (hex !== undefined) return hex;
  if (colorSpace === 'oklch') return `oklch(${components.join(' ')})`;
  throw new Error(`${path}: color space ${colorSpace} has no hex`);
}

/** Mantine's scheme colors by the color token that replaces each. */
const mantineRoles = {
  '--mantine-color-body': 'page',
  '--mantine-color-text': 'ink',
  '--mantine-color-bright': 'ink',
  '--mantine-color-dimmed': 'ink-2',
  '--mantine-color-placeholder': 'ink-2',
  '--mantine-color-anchor': 'accent',
  '--mantine-color-default': 'page',
  '--mantine-color-default-hover': 'raised',
  '--mantine-color-default-color': 'ink',
  '--mantine-color-default-border': 'control-line',
  '--mantine-color-error': 'danger-text',
  '--mantine-primary-color-contrast': 'on-accent',
  '--mantine-color-accent-filled': 'accent',
  '--mantine-color-accent-filled-hover': 'accent-hover',
  '--mantine-color-accent-light': 'accent-soft',
  '--mantine-color-accent-light-color': 'accent',
};

function mantineTheme(tokens: unknown) {
  const v = (path: string) => cssVar(tokens, path);
  return {
    fontFamily: v('font.family'),
    fontFamilyMonospace: v('font.mono'),
    fontSizes: {
      xs: v('type.caption.font-size'),
      sm: v('type.ui-small.font-size'),
      md: v('type.ui-body.font-size'),
      lg: v('type.lead.font-size'),
      xl: v('type.h3.font-size'),
    },
    spacing: Object.fromEntries(['xs', 'sm', 'md', 'lg', 'xl'].map((step) => [step, v(`space.${step}`)])),
    radius: { xs: v('radius.sm'), sm: v('radius.sm'), md: v('radius.md'), lg: v('radius.lg'), xl: v('radius.lg') },
    // Controls and tables take the medium radius.
    defaultRadius: 'md',
    headings: {
      fontFamily: v('font.family'),
      sizes: {
        h1: { fontSize: v('type.ui-h1.font-size'), fontWeight: v('type.ui-h1.font-weight') },
        h2: { fontSize: v('type.ui-h2.font-size'), fontWeight: v('type.ui-h2.font-weight') },
        h3: {
          fontSize: v('type.ui-h3.font-size'),
          fontWeight: v('type.ui-h3.font-weight'),
          lineHeight: v('type.ui-h3.line-height'),
        },
      },
    },
    // Mantine needs ten shades; the scheme variables below replace the ones the site's components read.
    colors: { accent: colorsTuple(color(tokens, 'color.light.accent')) },
    primaryColor: 'accent',
    white: color(tokens, 'color.light.page'),
    black: color(tokens, 'color.light.ink'),
    // Mantine runs transitions under prefers-reduced-motion unless this is set.
    respectReducedMotion: true,
  };
}

function moduleSource(tokens: unknown): string {
  for (const role of Object.values(mantineRoles))
    for (const scheme of ['light', 'dark']) token(tokens, `color.${scheme}.${role}`);
  const variables = Object.fromEntries(Object.entries(mantineRoles).map(([name, role]) => [name, `var(--cl-${role})`]));
  const pageColors = { light: color(tokens, 'color.light.page'), dark: color(tokens, 'color.dark.page') };
  return [
    `// Generated by scripts/tokens.ts from brand/tokens.json of CedarLoom/cedarloom at ${brandCommit} (pnpm run tokens): do not edit.`,
    '',
    "/** The Mantine theme of the tokens, for Mantine's `createTheme`. */",
    `export const theme = ${JSON.stringify(mantineTheme(tokens), null, 2)} as const;`,
    '',
    '/** The scheme colors Mantine derives from its palette, set to the variables of `brand/tokens.css`, for `cssVariablesResolver`. */',
    `export const cssVariables = ${JSON.stringify({ variables: {}, light: variables, dark: variables }, null, 2)} as const;`,
    '',
    '/** The page color per scheme, for the browser bar. */',
    `export const pageColors = ${JSON.stringify(pageColors, null, 2)} as const;`,
    '',
  ].join('\n');
}

/** The files this script writes, by their path in the site. */
async function outputs(): Promise<Record<string, Uint8Array | string>> {
  const files: Record<string, Uint8Array | string> = Object.fromEntries(
    await Promise.all(Object.entries(copies).map(async ([file, path]) => [file, await fetchBrand(path)] as const)),
  );
  const css = await fetchText('tokens.css');
  files['src/brand/tokens.css'] =
    `/* Fetched by scripts/tokens.ts from brand/tokens.css of CedarLoom/cedarloom at ${brandCommit}: do not edit. */\n${css}`;
  const tokens: unknown = JSON.parse(await fetchText('tokens.json'));
  files['src/theme/theme.generated.ts'] = moduleSource(tokens);
  return files;
}

for (const [filename, contents] of Object.entries(await outputs())) {
  const file = new URL(filename, root);
  mkdirSync(new URL('.', file), { recursive: true });
  writeFileSync(file, contents);
}
