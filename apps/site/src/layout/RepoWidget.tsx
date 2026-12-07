import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Group, VisuallyHidden } from '@mantine/core';

// Icons: GitHub Octicons v19.33.0 (https://github.com/primer/octicons), MIT License, Copyright (c) 2026 GitHub Inc.
const markGithub =
  'M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656';
const star =
  'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Zm0 2.445L6.615 5.5a.75.75 0 0 1-.564.41l-3.097.45 2.24 2.184a.75.75 0 0 1 .216.664l-.528 3.084 2.769-1.456a.75.75 0 0 1 .698 0l2.77 1.456-.53-3.084a.75.75 0 0 1 .216-.664l2.24-2.183-3.096-.45a.75.75 0 0 1-.564-.41L8 2.694Z';
const repoForked =
  'M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z';

function Octicon({ path, size }: { path: string; size: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} fill="currentColor" aria-hidden="true" focusable="false">
      <path d={path} />
    </svg>
  );
}

const repo = 'CedarLoom/directory';

/** The link to the Directory's repository with its star and fork counts as of the build; without counts, the name only. */
export function RepoWidget({ facts }: { facts: { readonly stars?: number; readonly forks?: number } }) {
  const { i18n } = useLingui();
  const count = (n: number) => i18n.number(n, { notation: 'compact' });
  return (
    <Anchor href={`https://github.com/${repo}`} rel="noopener noreferrer" className="repo-widget">
      <Octicon path={markGithub} size={24} />
      <span className="repo-widget-text">
        <span className="repo-widget-name">{repo}</span>
        {(facts.stars !== undefined || facts.forks !== undefined) && (
          <Group gap="xs" wrap="nowrap" component="span" className="repo-widget-facts" data-numeric>
            {facts.stars !== undefined && (
              <Group gap={4} wrap="nowrap" component="span">
                <Octicon path={star} size={12} />
                <VisuallyHidden>
                  <Trans id="repo.stars">Stars</Trans>
                </VisuallyHidden>
                {count(facts.stars)}
              </Group>
            )}
            {facts.forks !== undefined && (
              <Group gap={4} wrap="nowrap" component="span">
                <Octicon path={repoForked} size={12} />
                <VisuallyHidden>
                  <Trans id="repo.forks">Forks</Trans>
                </VisuallyHidden>
                {count(facts.forks)}
              </Group>
            )}
          </Group>
        )}
      </span>
    </Anchor>
  );
}
