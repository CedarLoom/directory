import { expect, test } from 'vitest';
import { readMinutes } from './read-time.ts';

test.each([
  [{ words: 0, scriptLines: 0 }, 1],
  [{ words: 200, scriptLines: 0 }, 1],
  [{ words: 201, scriptLines: 0 }, 2],
  [{ words: 4300, scriptLines: 120 }, 28],
])('reads %j in %i minutes', (size, minutes) => expect(readMinutes(size)).toBe(minutes));
