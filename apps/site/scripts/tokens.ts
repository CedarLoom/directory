import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { colorsTuple } from '@mantine/core';
import { z } from 'zod';

// The shared CedarLoom design files come from @cedarloom/brand at the version the workspace catalog pins; this script
// turns its tokens and site list into the site's Mantine theme and top bar.
// The package exports its files, not its manifest: the manifest sits beside them.
const brand = dirname(createRequire(import.meta.url).resolve('@cedarloom/brand/tokens.json'));
const readBrand = (path: string): string => readFileSync(join(brand, path), 'utf8');
const { version } = z.object({ version: z.string() }).parse(JSON.parse(readBrand('package.json')));
const source = `@cedarloom/brand ${version}`;
const root = new URL('../', import.meta.url);

function isGroup(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function token(tokens: unknown, path: string): unknown {
  let node = tokens;
  for (const key of path.split('.')) node = isGroup(node) ? node[key] : undefined;
  if (!isGroup(node) || node['$value'] === undefined) throw new Error(`tokens.json of ${source}: no token ${path}`);
  return node['$value'];
}

const colorObject = z.object({
  colorSpace: z.string(),
  components: z.array(z.number()),
  hex: z
    .string()
    .regex(/^#[\da-f]{6}$/i)
    .optional(),
});
const colorValue = z.union([z.string().regex(/^\{.+\}$/), colorObject]);

/** The custom property of tokens.css that holds a token of a shared group. */
function cssVar(tokens: unknown, path: string): string {
  token(tokens, path);
  return `var(--cl-${path.replaceAll('.', '-')})`;
}

/** A color token's value, through its aliases. */
function colorToken(tokens: unknown, path: string): z.infer<typeof colorObject> {
  const value = colorValue.parse(token(tokens, path));
  return typeof value === 'string' ? colorToken(tokens, value.slice(1, -1)) : value;
}

/** A color token as CSS: its hex, else its oklch components. */
function color(tokens: unknown, path: string): string {
  const { colorSpace, components, hex } = colorToken(tokens, path);
  if (hex !== undefined) return hex;
  if (colorSpace === 'oklch') return `oklch(${components.join(' ')})`;
  throw new Error(`${path}: color space ${colorSpace} has no hex`);
}

/** A color token as linear sRGB, from its hex or from OKLCH by the OKLab matrices (https://bottosson.github.io/posts/oklab/). */
function linearRgb(tokens: unknown, path: string): number[] {
  const { colorSpace, components, hex } = colorToken(tokens, path);
  if (hex !== undefined) {
    return [1, 3, 5].map((at) => {
      const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
  }
  if (colorSpace !== 'oklch') throw new Error(`${path}: color space ${colorSpace} has no hex`);
  const [lightness = 0, chroma = 0, hue = 0] = components;
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((channel) => Math.min(1, Math.max(0, channel)));
}

function gammaEncode(channel: number): number {
  return channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;
}

/** A color token as hex, for places that take no other color syntax. */
function hexColor(tokens: unknown, path: string): string {
  const bytes = linearRgb(tokens, path).map((channel) =>
    Math.round(gammaEncode(channel) * 255)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${bytes.join('')}`;
}

/** The WCAG 2.2 contrast ratio of two color tokens. */
function contrast(tokens: unknown, foreground: string, background: string): number {
  const luminance = (path: string) => {
    const [r = 0, g = 0, b = 0] = linearRgb(tokens, path);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  };
  const [lighter, darker] = [luminance(foreground), luminance(background)].toSorted((x, y) => y - x);
  return (lighter ?? 0) / (darker ?? 1);
}

/** The pairs the site shows, by minimum ratio: text at 4.5:1; control borders, the focus ring, fills and icons at 3:1. */
const contrastPairs: [number, string, string[]][] = [
  [4.5, 'ink', ['page', 'surface', 'raised', 'accent-soft']],
  [4.5, 'ink-2', ['page', 'surface', 'raised', 'accent-soft']],
  [4.5, 'accent', ['page', 'surface', 'raised', 'accent-soft']],
  [4.5, 'on-accent', ['accent', 'accent-hover']],
  [4.5, 'warn-text', ['warn-fill']],
  [4.5, 'danger-text', ['danger-fill', 'page', 'surface']],
  [3, 'control-line', ['page', 'surface', 'raised']],
  [3, 'focus', ['page', 'surface']],
  [3, 'accent', ['raised']],
  [3, 'warn-line', ['warn-fill']],
  [3, 'danger', ['danger-fill']],
];

function checkContrast(tokens: unknown): void {
  const failures = ['light', 'dark'].flatMap((scheme) =>
    contrastPairs.flatMap(([minimum, foreground, backgrounds]) =>
      backgrounds.flatMap((background) => {
        const ratio = contrast(tokens, `color.${scheme}.${foreground}`, `color.${scheme}.${background}`);
        return ratio < minimum
          ? [`${scheme}: ${foreground} on ${background} is ${ratio.toFixed(2)}:1, under ${minimum}:1`]
          : [];
      }),
    ),
  );
  if (failures.length > 0) throw new Error(`tokens.json of ${source}:\n${failures.join('\n')}`);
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
  const pageColors = { light: hexColor(tokens, 'color.light.page'), dark: hexColor(tokens, 'color.dark.page') };
  return [
    `// Generated by scripts/tokens.ts from tokens.json of ${source} (pnpm run tokens): do not edit.`,
    '',
    "/** The Mantine theme of the tokens, for Mantine's `createTheme`. */",
    `export const theme = ${JSON.stringify(mantineTheme(tokens), null, 2)} as const;`,
    '',
    '/** The scheme colors Mantine derives from its palette, set to the variables of its `tokens.css`, for `cssVariablesResolver`. */',
    `export const cssVariables = ${JSON.stringify({ variables: {}, light: variables, dark: variables }, null, 2)} as const;`,
    '',
    '/** The page color per scheme, for the browser bar. */',
    `export const pageColors = ${JSON.stringify(pageColors, null, 2)} as const;`,
    '',
  ].join('\n');
}

/** products.json: every CedarLoom product. The product switcher every CedarLoom site shares shows the main ones, in this order. */
const productList = z.object({
  products: z.array(
    z.object({
      name: z.string().min(1),
      menu: z.string().min(1).optional(),
      line: z.string().min(1).optional(),
      docs: z.url({ protocol: /^https$/ }),
      status: z.literal('experimental').optional(),
      main: z.literal(true).optional(),
    }),
  ),
});

function productsSource({ products }: z.infer<typeof productList>): string {
  const switcher = products
    .filter(({ main }) => main)
    .map(({ name, menu, line, docs, status }) => ({
      name: menu ?? name,
      line,
      url: docs,
      experimental: status === 'experimental',
    }));
  return [
    `// Generated by scripts/tokens.ts from products.json of ${source} (pnpm run tokens): do not edit.`,
    '',
    '/** The main CedarLoom products, by their menu name, in the order of the product switcher every CedarLoom site shares. */',
    `export const products = ${JSON.stringify(switcher, null, 2)} as const;`,
    '',
  ].join('\n');
}

/** The files this script writes, by their path in the site. */
function outputs(): Record<string, string> {
  const tokens: unknown = JSON.parse(readBrand('tokens.json'));
  checkContrast(tokens);
  return {
    'src/theme/theme.generated.ts': moduleSource(tokens),
    'src/brand/products.generated.ts': productsSource(productList.parse(JSON.parse(readBrand('products.json')))),
  };
}

for (const [filename, contents] of Object.entries(outputs())) {
  const file = new URL(filename, root);
  mkdirSync(new URL('.', file), { recursive: true });
  writeFileSync(file, contents);
}
