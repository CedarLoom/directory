import { setTimeout as delay } from 'node:timers/promises';

/** Time as the collector reads it; tests pass a fake. */
export interface Clock {
  now(): number;
  /** Ends early, rejecting, once `signal` aborts. */
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

export const systemClock: Clock = {
  now: () => Date.now(),
  sleep: async (ms, signal) => {
    await delay(ms, undefined, { signal });
  },
};
