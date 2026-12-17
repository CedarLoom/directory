import { fencedLines } from './fenced-lines.ts';

/** The topics that make an item high stakes, each with the words that name it, lower case and plural forms listed. */
export const highStakesTopics = [
  {
    topic: 'authentication',
    words: [
      'auth',
      'authentication',
      'authorization',
      'oauth',
      'oauth2',
      'oidc',
      'openid',
      'saml',
      'sso',
      'jwt',
      'jwts',
      'login',
      'logins',
      'password',
      'passwords',
      'mfa',
      '2fa',
    ],
  },
  {
    topic: 'databases',
    words: [
      'database',
      'databases',
      'sql',
      'postgres',
      'postgresql',
      'mysql',
      'mariadb',
      'sqlite',
      'mongodb',
      'redis',
      'dynamodb',
      'supabase',
      'prisma',
    ],
  },
  {
    topic: 'secrets',
    words: [
      'secret',
      'secrets',
      'credential',
      'credentials',
      'api key',
      'api keys',
      'private key',
      'private keys',
      'hashicorp vault',
      'kms',
      'encryption',
    ],
  },
  {
    topic: 'infrastructure',
    words: [
      'infrastructure',
      'terraform',
      'opentofu',
      'pulumi',
      'cloudformation',
      'kubernetes',
      'k8s',
      'helm',
      'ansible',
      'iam',
      'firewall',
    ],
  },
  {
    topic: 'data-access',
    words: ['data access', 'access control', 'row level security', 'rls', 'pii', 'personal data', 'gdpr', 'hipaa'],
  },
] as const;

export type HighStakesTopic = (typeof highStakesTopics)[number]['topic'];

/** Lower-case words split by every character that is no letter or digit, padded so a word matches whole. */
function wordsOf(text: string): string {
  return ` ${text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '')
    .join(' ')} `;
}

// The body counts by its headings only: a passing mention, such as a password-protected PDF, names no topic of the item.
// `s` lets a line or paragraph separator or a lone carriage return in a heading's title count as the title, as in content-signals.ts.
const heading = /^ {0,3}#{1,6}[ \t](.*)$/s;
// A block quote or list item holds headings and fences as the top level does, so its markers are read past.
const containerMarkers = /^(?: {0,3}(?:>[ \t]?|(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$)))*/;

/** The Markdown headings of a body, also in block quotes and list items; a `#` comment in a fenced code block is none. */
function headingsOf(body: string): string[] {
  const lines = body.split(/\r?\n/).map((text, line) => ({ line, text: text.replace(containerMarkers, '') }));
  const fenced = fencedLines(lines);
  return lines.flatMap(({ line, text }) => (fenced.has(line) ? [] : (heading.exec(text)?.slice(1, 2) ?? [])));
}

/**
 * Whether the item's name, description, tags or Markdown headings name a high-stakes topic. Words match whole and in
 * any case, within one of these texts; hyphens, underscores and other separators count as spaces, so
 * `secure-database-setup` names databases.
 */
export function isHighStakes(item: {
  name: string;
  description: string | undefined;
  tags: readonly string[];
  body: string;
}): boolean {
  const texts = [item.name, item.description ?? '', ...item.tags, ...headingsOf(item.body)].map(wordsOf);
  return highStakesTopics.some(({ words }) => words.some((word) => texts.some((text) => text.includes(` ${word} `))));
}
