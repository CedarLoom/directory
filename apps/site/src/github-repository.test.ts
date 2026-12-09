import { expect, it } from 'vitest';
import { repositoryOfId } from './github-repository.ts';

it('reads the repository of a repository id, undoing its escapes', () => {
  expect(repositoryOfId('gh.example-org.my_2erepo_5fx')).toEqual({ owner: 'example-org', repo: 'my.repo_x' });
});

it('reads no repository from an id with a path or of another host', () => {
  expect(repositoryOfId('gh.example-org.plugins.code-review')).toBeUndefined();
  expect(repositoryOfId('io.github.example-org.weather')).toBeUndefined();
});
