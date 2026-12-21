import type { HttpClient } from './http-client.ts';

export interface Repository {
  owner: string;
  repo: string;
}

export const userAgent = 'cedarloom-directory-collector';

/** Headers of every GitHub API request. */
export function gitHubHeaders(token: string): Record<string, string> {
  return {
    'user-agent': userAgent,
    'x-github-api-version': '2026-03-10',
    authorization: `Bearer ${token}`,
  };
}

/** Reads one file, of the default branch unless `ref` names another, into memory; the raw media type also serves files over 1 MB. */
export function readRepositoryFile(
  client: HttpClient,
  { owner, repo, ref }: Repository & { ref?: string | undefined },
  path: string,
  limits: { maxBytes: number; handled?: (failure: unknown) => boolean },
): Promise<string> {
  const query = ref === undefined ? '' : `?ref=${encodeURIComponent(ref)}`;
  return client.getText(`https://api.github.com/repos/${owner}/${repo}/contents/${path}${query}`, {
    accept: 'application/vnd.github.raw+json',
    ...limits,
  });
}
