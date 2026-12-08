import { z } from 'zod';
import { gitSha } from './fields.ts';

/** The source kinds of a marketplace entry; `path` is a relative path, `other` any kind outside the official list. */
const sourceKinds = ['path', 'github', 'url', 'git-subdir', 'npm', 'archive', 'command', 'other'] as const;
export const sourceKind = z.enum(sourceKinds);
export type SourceKind = z.infer<typeof sourceKind>;

// `sha` is a commit for a git source and a SHA-256 digest for an archive.
export const pin = z.enum(['sha', 'ref', 'version', 'marketplace-commit', 'none']);
export type Pin = z.infer<typeof pin>;

// Upstream entries carry more keys than these; only the keys that decide the pin are read.
const gitSource = z.looseObject({ sha: gitSha.optional(), ref: z.string().min(1).optional() });
const npmSource = z.looseObject({ package: z.string().min(1), version: z.string().min(1).optional() });
// The reference writes the digest as 64 hex characters in either case.
const archiveSource = z.looseObject({
  sha256: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/)
    .optional(),
});
const entrySource = z.union([z.string().min(1), z.looseObject({ source: z.string() })]);

// A package name with a version appended, such as `@org/name@2.0.0`; a tarball URL never matches.
const appendedVersion = /^(?:@[^@/\s]+\/)?[^@/\s]+@/;
// `name@1.2.3` or `@scope/name@1.2.3`: a range, a tag or a URL resolves to whatever the registry holds when fetched.
const npmExact = /^(?:@[^@/\s]+\/)?[^@/\s]+@v?\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/;

/** An npm package spec names one exact version. */
export function npmExactSpec(spec: string): boolean {
  return npmExact.test(spec);
}

function gitPin(source: unknown): Pin {
  const { sha, ref } = gitSource.parse(source);
  // Claude Code 2.1.325 and later also take a full commit id as `ref`.
  if (sha !== undefined || gitSha.safeParse(ref).success) return 'sha';
  return ref === undefined ? 'none' : 'ref';
}

function npmPin(source: unknown): Pin {
  const { package: name, version } = npmSource.parse(source);
  // `version` applies only to a package name without a version appended.
  const spec = version === undefined || appendedVersion.test(name) ? name : `${name}@${version}`;
  return npmExactSpec(spec) ? 'version' : 'none';
}

/** Reads the `source` value of a marketplace entry; a known kind with malformed pin keys is refused. */
export function classifySource(source: unknown): { kind: SourceKind; pin: Pin } {
  const parsed = entrySource.parse(source);
  if (typeof parsed === 'string') return { kind: 'path', pin: 'marketplace-commit' };
  switch (parsed.source) {
    case 'github':
    case 'url':
    case 'git-subdir':
      return { kind: parsed.source, pin: gitPin(parsed) };
    case 'npm':
      return { kind: 'npm', pin: npmPin(parsed) };
    case 'archive':
      return { kind: 'archive', pin: archiveSource.parse(parsed).sha256 === undefined ? 'none' : 'sha' };
    case 'command':
      return { kind: 'command', pin: 'none' };
    default:
      return { kind: 'other', pin: 'none' };
  }
}
