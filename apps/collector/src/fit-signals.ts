// The words of a skill or command name that take over a step CedarLoom runs itself, by that step.
const stepWords: Readonly<Record<string, string>> = {
  plan: 'planning',
  plans: 'planning',
  planner: 'planning',
  planning: 'planning',
  review: 'review',
  reviewer: 'review',
  reviewing: 'review',
  reviews: 'review',
  worktree: 'worktrees',
  worktrees: 'worktrees',
  merge: 'merges',
  merges: 'merges',
  merging: 'merges',
};
const steps = ['planning', 'review', 'worktrees', 'merges'];
const hookEvents = ['SessionStart', 'UserPromptSubmit', 'PreToolUse'];

/** The steps among planning, review, worktrees and merges that a word of one of the names takes over. */
export function ownedSteps(names: readonly string[]): string[] {
  const owned = new Set(
    names.flatMap((name) =>
      name
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .flatMap((word) => stepWords[word] ?? []),
    ),
  );
  return steps.filter((step) => owned.has(step));
}

function andList(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1) ?? ''}`;
}

export interface FitSignals {
  /** The events whose hooks run every time, of any of the item's hooks files. */
  alwaysOnEvents: readonly string[];
  /** The steps its skill or command names take over. */
  steps: readonly string[];
  /** What holds those names: the skill itself or a plugin's skills and commands. */
  owner: 'skill' | 'plugin';
}

/** `may-conflict` with the signals as its reason when an always-on hook or an owned step sets it, else `not-assessed`. */
export function signalFit({ alwaysOnEvents, steps: owned, owner }: FitSignals) {
  const events = hookEvents.filter((event) => alwaysOnEvents.includes(event));
  const reasons = [
    ...(events.length === 0 ? [] : [`hooks that always run on ${andList(events)}`]),
    ...(owned.length === 0 ? [] : [`${owner === 'skill' ? 'a skill' : 'skills or commands'} for ${andList(owned)}`]),
  ];
  if (reasons.length === 0) return { label: 'not-assessed' as const, tags: [] };
  const reason = reasons.join('; ');
  return { label: 'may-conflict' as const, tags: [], reason: `${reason.charAt(0).toUpperCase()}${reason.slice(1)}.` };
}
