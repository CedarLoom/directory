import { expect, it } from 'vitest';
import type { HttpClient } from './http-client.ts';
import { quantizeCount, receptionSignals, sentimentScore } from './reception.ts';
import { buildRecord } from './records.ts';
import { readFacts } from './repository-facts.ts';

it('quantizes counts above 99 to two significant digits', () => {
  expect([
    quantizeCount(0),
    quantizeCount(42),
    quantizeCount(99),
    quantizeCount(104),
    quantizeCount(5001),
    quantizeCount(5149),
  ]).toEqual([0, 42, 99, 100, 5000, 5100]);
});

it('scores neutral 0.5 with no issues or reactions, higher with positive reception, lower with unresolved issues and negative reactions', () => {
  expect(sentimentScore({ openIssues: 0, closedIssues: 0, positiveReactions: 0, negativeReactions: 0 })).toBe(0.5);
  expect(sentimentScore({ openIssues: 5, closedIssues: 95, positiveReactions: 20, negativeReactions: 0 })).toBe(0.9);
  expect(sentimentScore({ openIssues: 95, closedIssues: 5, positiveReactions: 0, negativeReactions: 20 })).toBe(0.1);
});

it('builds quantized reception signals from repository facts, catalog listings, and star trend', () => {
  expect(
    receptionSignals(
      {
        stars: 5004,
        forks: 124,
        openIssues: 10,
        closedIssues: 90,
        positiveReactions: 18,
        negativeReactions: 0,
        ownerType: 'organization',
        topics: [],
      },
      2,
      { starTrend: -0.05, starsGained30d: -12 },
    ),
  ).toEqual({
    stars: 5000,
    starTrend: -0.05,
    starsGained30d: 0,
    adoption: 140,
    sentiment: 0.9,
  });
});

it('does not count a self-hosted marketplace as an independent catalog listing in adoption', () => {
  const record = buildRecord(
    {
      kind: 'skill',
      candidate: {
        kind: 'skill',
        id: 'gh.example-org.solo.skills.helper',
        name: 'helper',
        location: { owner: 'example-org', repo: 'solo', path: 'skills/helper', ref: 'HEAD' },
        links: { source: 'https://github.com/example-org/solo/tree/HEAD/skills/helper' },
        listedIn: ['gh.example-org.solo'],
        provenance: ['github'],
      },
      facts: { stars: 50, forks: 0, ownerType: 'organization', topics: [] },
      text: '---\nname: helper\ndescription: Helps run a focused workflow step clearly and reliably across projects.\n---\nBody line.\n',
      scripts: [],
      folders: { scripts: 0, references: 0, assets: 0 },
      entries: [],
      tests: false,
      licenseFile: false,
    },
    '2026-11-16',
  );
  expect(record.value.signals['adoption']).toBe(0);
});

const GRAPHQL_RECEPTION_RESPONSE = {
  data: {
    a0: {
      nameWithOwner: 'example-org/liked',
      stargazerCount: 250,
      forkCount: 34,
      openIssues: { totalCount: 8 },
      closedIssues: { totalCount: 42 },
      recentIssues: {
        nodes: [
          null,
          {
            reactionGroups: [
              { content: 'THUMBS_UP', reactors: { totalCount: 6 } },
              { content: 'THUMBS_DOWN', reactors: { totalCount: 2 } },
              { content: 'CONFUSED', reactors: { totalCount: 1 } },
            ],
          },
          { reactionGroups: null },
        ],
      },
      recentReleases: {
        nodes: [{ reactionGroups: [{ content: 'ROCKET', reactors: { totalCount: 4 } }] }],
      },
      description: null,
      pushedAt: '2026-11-10T09:00:00Z',
      isArchived: false,
      licenseInfo: { spdxId: 'MIT' },
      owner: { kind: 'Organization', avatarUrl: 'https://avatars.githubusercontent.com/u/1?v=4' },
      defaultBranchRef: { target: { oid: 'a'.repeat(40), history: { totalCount: 5 } } },
      latestRelease: null,
      repositoryTopics: { nodes: [] },
    },
    a1: {
      nameWithOwner: 'example-org/nullable',
      stargazerCount: 10,
      forkCount: 0,
      openIssues: null,
      closedIssues: null,
      recentIssues: { nodes: null },
      recentReleases: null,
      description: null,
      pushedAt: null,
      isArchived: false,
      licenseInfo: null,
      owner: { kind: 'User', avatarUrl: 'https://avatars.githubusercontent.com/u/2?v=4' },
      defaultBranchRef: null,
      latestRelease: null,
      repositoryTopics: { nodes: [] },
    },
  },
};

it('reads forks, issues, reactions and nullable GraphQL connections in readFacts', async () => {
  const client: HttpClient = {
    requests: 0,
    getText: () => Promise.reject(new Error('unexpected getText')),
    postText: () => Promise.resolve(JSON.stringify(GRAPHQL_RECEPTION_RESPONSE)),
  };
  const { facts } = await readFacts(
    client,
    [
      { owner: 'example-org', repo: 'liked' },
      { owner: 'example-org', repo: 'nullable' },
    ],
    '2026-11-16',
  );
  expect(facts.get('gh.example-org.liked')).toMatchObject({
    stars: 250,
    forks: 34,
    openIssues: 8,
    closedIssues: 42,
    positiveReactions: 10,
    negativeReactions: 3,
  });
  expect(facts.get('gh.example-org.nullable')).toMatchObject({ stars: 10, forks: 0 });
});
