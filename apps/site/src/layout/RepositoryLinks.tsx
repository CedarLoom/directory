import { ExternalLink } from './ExternalLink.tsx';

/** GitHub repositories by owner and name, each linked, separated by commas. */
export function RepositoryLinks({ repositories }: { repositories: readonly string[] }) {
  return repositories.map((repository, index) => (
    <span key={repository}>
      {index > 0 && ', '}
      <ExternalLink href={`https://github.com/${repository}`}>{repository}</ExternalLink>
    </span>
  ));
}
