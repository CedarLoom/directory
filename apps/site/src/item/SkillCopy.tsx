import { Trans, useLingui } from '@lingui/react/macro';
import { Code, Text, Title } from '@mantine/core';
import type { ItemRecord } from '../data-types.ts';
import { CopyableCode } from './CopyableCode.tsx';

type CopyFrom = NonNullable<Extract<ItemRecord, { kind: 'skill' }>['copyFrom']>;

/** The skill folder at the commit the collector read, and the skills folders of Claude Code to copy it into. */
export function SkillCopy({ name, copyFrom: { repository, path, commit } }: { name: string; copyFrom: CopyFrom }) {
  const { t } = useLingui();
  const folder = `https://github.com/${repository}/tree/${commit}${path === '' ? '' : `/${path}`}`;
  const short = commit.slice(0, 7);
  const user = <Code>{`~/.claude/skills/${name}/`}</Code>;
  const project = <Code>{`.claude/skills/${name}/`}</Code>;
  return (
    <section aria-labelledby="install-heading">
      <Title order={2} id="install-heading">
        <Trans id="item.installHeading">Install</Trans>
      </Title>
      <Text size="sm" c="dimmed">
        <Trans id="item.skillCopyNote">
          The address below opens the skill folder at commit {short}. Copy that folder into {user} for every project or
          into {project} for one project.
        </Trans>
      </Text>
      <CopyableCode
        code={folder}
        label={t({ id: 'item.skillCopyFolder', message: `Folder of ${name} at commit ${short}` })}
      />
    </section>
  );
}
