import { type Frontmatter, textField } from './frontmatter.ts';

/** The topics that make an item high stakes, each with the words that name it, lower case and plural forms listed. */
export const highStakesTopics = [
  {
    topic: 'authentication',
    words: [
      'auth',
      'authentication',
      'authorization',
      'oauth',
      'oidc',
      'openid',
      'saml',
      'sso',
      'jwt',
      'login',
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
      'vault',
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
const heading = /^ {0,3}#{1,6}[ \t]+(.*)$/gm;

/**
 * Whether the item's name, tags, frontmatter `description` or Markdown headings name a high-stakes topic. Words match
 * whole and in any case; hyphens, underscores and other separators count as spaces, so `secure-database-setup` names
 * databases.
 */
export function isHighStakes(frontmatter: Frontmatter, name: string, tags: readonly string[]): boolean {
  const headings = [...frontmatter.body.matchAll(heading)].map(([, text]) => text ?? '');
  const description = textField(frontmatter, 'description') ?? '';
  const text = wordsOf([name, description, ...tags, ...headings].join('\n'));
  return highStakesTopics.some(({ words }) => words.some((word) => text.includes(` ${word} `)));
}
