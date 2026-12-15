import { spawn } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { RunClaude } from './providers/auditor/claude-cli.ts';

/**
 * Runs the local `claude` in an empty folder, so no project file or instruction reaches the model, and resolves with its
 * standard output, which holds its error too when it exits with one.
 */
export async function claudeProcess(): Promise<RunClaude> {
  const folder = await mkdtemp(join(tmpdir(), 'directory-audit-'));
  return (args, input) =>
    new Promise((resolve, reject) => {
      // Without an API key in its environment, claude answers on the user's own subscription.
      const { ANTHROPIC_API_KEY: _key, ...env } = process.env;
      const child = spawn('claude', args, { cwd: folder, env, stdio: ['pipe', 'pipe', 'ignore'] });
      let output = '';
      child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
        output += chunk;
      });
      child.on('error', reject);
      child.on('close', (code) =>
        output.trim() === '' ? reject(new Error(`claude exited with ${code} and no output`)) : resolve(output),
      );
      child.stdin.end(input);
    });
}
