// Runs git and returns its output.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
export const git = async (...args: string[]) => (await run('git', args, { maxBuffer: 64 * 1024 * 1024 })).stdout.trim();
