import type { Repository } from './github-contents.ts';
import { repositoryId } from './github-location.ts';

/** The repositories of the makers of this Directory, whose items are listed whatever their rank. */
export const makersRepositories: readonly Repository[] = [{ owner: 'CedarLoom', repo: 'cedarloom' }];

const makersIds: ReadonlySet<string> = new Set(makersRepositories.map((repository) => repositoryId(repository)));

/** Whether a repository is one of the makers of this Directory. */
export function isMakersRepository(repository: Repository): boolean {
  return makersIds.has(repositoryId(repository));
}
