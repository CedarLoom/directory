import { chmod, mkdtempDisposable, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { claudeProcess } from './claude-process.ts';

it('runs claude in an empty folder without the API key and resolves with its output', async () => {
  await using bin = await mkdtempDisposable(join(tmpdir(), 'fake-claude-'));
  // Echoes its input, whether it sees an API key and the folder it runs in.
  await writeFile(
    join(bin.path, 'claude'),
    '#!/bin/sh\nprintf "%s %s %s" "$(cat)" "${ANTHROPIC_API_KEY:-no-key}" "$PWD"\n',
  );
  await chmod(join(bin.path, 'claude'), 0o755);
  vi.stubEnv('PATH', `${bin.path}${delimiter}${process.env['PATH'] ?? ''}`);
  vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-test');
  const output = await (await claudeProcess())(['-p'], 'the text');
  vi.unstubAllEnvs();
  expect(output).toMatch(/^the text no-key \S*directory-audit-\w+$/);
});
