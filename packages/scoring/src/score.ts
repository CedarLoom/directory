import type { ItemAudit, Rubric } from '@directory/contracts';

type Signal = Rubric['signals'][number];
type Scale = Signal['scale'];
type Flag = Rubric['flagPenalties'][number]['flag'];

/** The parts of a record the scorer reads; every record contract has them. */
export interface Scorable {
  kind: Rubric['kind'];
  license: {
    spdx?: string | undefined;
    source?: string | undefined;
    class: 'permissive' | 'copyleft' | 'source-available' | 'none';
    withheld?: true | undefined;
  };
  maintenance?: { pushedAt: string; recentCommits: 'none' | '1-4' | '5+'; archived: boolean } | undefined;
  itemLastCommit?: string | undefined;
  signals: Readonly<Record<string, number | boolean>>;
  flags: readonly Flag[];
  audit?: Pick<ItemAudit, 'model' | 'answers'> | undefined;
}

export interface Score {
  rubric: { kind: Rubric['kind']; version: string };
  total: number;
  parts: { signal: string; points: number; max: number; closedGate?: string }[];
  judged?: { model: string; total: number; parts: { criterion: string; points: number; max: number }[] } | undefined;
}

interface Context {
  record: Scorable;
  rubric: Rubric;
  signal: Signal;
  /** The run date as milliseconds since the epoch. */
  now: number;
}

const day = 86_400_000;

// Points are kept in hundredths, so a total is the same on every platform and run.
function hundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(share: number): number {
  return Math.min(1, Math.max(0, share));
}

function recordSignal(record: Scorable, id: string): number | boolean {
  const value = record.signals[id];
  if (value === undefined) throw new Error(`The ${record.kind} record has no signal ${id}`);
  return value;
}

function signalValue({ record, signal }: Context): number | boolean {
  return recordSignal(record, signal.id);
}

/** The gate of a signal whose gate signal is neither true nor above 0, such as an item without a body. */
function closedGate({ record, signal }: Context): string | undefined {
  if (signal.gate === undefined) return undefined;
  const value = recordSignal(record, signal.gate);
  return value === true || (typeof value === 'number' && value > 0) ? undefined : signal.gate;
}

function numberSignal(context: Context): number {
  const value = signalValue(context);
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new TypeError(`Signal ${context.signal.id} is not a finite number`);
  return value;
}

function ageShare(steps: { days: number; share: number }[], since: string | undefined, now: number): number {
  if (since === undefined) return 0;
  const days = Math.floor((now - Date.parse(since)) / day);
  return steps.find((step) => days <= step.days)?.share ?? 0;
}

/**
 * The date item age counts from: the item's own last commit, or the repository's last push when that is earlier, as a
 * committer sets the commit date and may set it in the future.
 */
export function itemAgeSince({ itemLastCommit, maintenance }: Pick<Scorable, 'itemLastCommit' | 'maintenance'>) {
  const pushed = maintenance?.pushedAt;
  if (itemLastCommit === undefined || pushed === undefined) return itemLastCommit ?? pushed;
  return pushed.slice(0, 10) < itemLastCommit ? pushed : itemLastCommit;
}

function flagsShare({ record, rubric, signal }: Context): number {
  const penalty = rubric.flagPenalties
    .filter(({ flag }) => record.flags.includes(flag))
    .reduce((sum, { points }) => sum + points, 0);
  return clamp((signal.max - penalty) / signal.max);
}

type Penalties = Pick<Rubric, 'flagPenalties'> | undefined;

function costsPoints(flag: Flag, rubric: Penalties): boolean {
  return rubric?.flagPenalties.some((penalty) => penalty.flag === flag && penalty.points > 0) ?? false;
}

/** The flags the rubric that scored the item takes points off for: its safety flags. */
export function safetyFlags<F extends Flag>(flags: readonly F[], rubric: Penalties): F[] {
  return flags.filter((flag) => costsPoints(flag, rubric));
}

/**
 * The flags the rubric that scored the item takes no points off for, such as declared capabilities: information
 * labels, shown and never penalized; only the high-stakes rule reads one, to cap the total. Without a rubric every flag
 * is one.
 */
export function informationLabels<F extends Flag>(flags: readonly F[], rubric: Penalties): F[] {
  return flags.filter((flag) => !costsPoints(flag, rubric));
}

function licenseLevel({ license }: Scorable): keyof Extract<Scale, { type: 'license' }>['levels'] {
  // Class `none` with a source: the item states a license that no SPDX id names or whose class is not known.
  return license.class === 'none' && license.source !== undefined && license.withheld !== true
    ? 'custom'
    : license.class;
}

/** The share of a scale that reads the record's own signal value. */
function signalShare(
  scale: Extract<Scale, { type: 'present' | 'linear' | 'log' | 'within' }>,
  context: Context,
): number {
  if (scale.type === 'present') return signalValue(context) === true ? 1 : 0;
  if (scale.type === 'linear') return clamp((numberSignal(context) - scale.zero) / (scale.full - scale.zero));
  if (scale.type === 'log') {
    const value = Math.max(0, numberSignal(context));
    const lo = Math.log10(scale.zero + 1);
    const hi = Math.log10(scale.full + 1);
    return clamp((Math.log10(value + 1) - lo) / (hi - lo));
  }
  const value = numberSignal(context);
  return value >= scale.min && value <= (scale.max ?? Number.POSITIVE_INFINITY) ? 1 : 0;
}

function shareOf(scale: Scale, context: Context): number {
  const { maintenance } = context.record;
  if (scale.type === 'push-age') return ageShare(scale.steps, maintenance?.pushedAt, context.now);
  if (scale.type === 'item-age') return ageShare(scale.steps, itemAgeSince(context.record), context.now);
  if (scale.type === 'recent-commits') return maintenance === undefined ? 0 : scale.levels[maintenance.recentCommits];
  if (scale.type === 'license') return scale.levels[licenseLevel(context.record)];
  if (scale.type === 'flags') return flagsShare(context);
  return signalShare(scale, context);
}

function part(context: Context): Score['parts'][number] {
  const { record, signal } = context;
  if (record.maintenance?.archived === true && signal.group === 'maintenance')
    return { signal: signal.id, points: 0, max: signal.max };
  const gate = closedGate(context);
  if (gate !== undefined) return { signal: signal.id, points: 0, max: signal.max, closedGate: gate };
  return { signal: signal.id, points: hundredths(signal.max * shareOf(signal.scale, context)), max: signal.max };
}

/** The parts of the rubric's signals that `signals` holds, such as those one file decides before a run reads the rest. */
export function signalParts(rubric: Rubric, signals: Scorable['signals']): Score['parts'] {
  const record: Scorable = { kind: rubric.kind, license: { class: 'none' }, signals, flags: [] };
  return rubric.signals
    .filter(({ id }) => Object.hasOwn(signals, id))
    .map((signal) => part({ record, rubric, signal, now: 0 }));
}

/**
 * The most points the rubric's high-stakes rule leaves a record: its `maxTotal` for a high-stakes record without the
 * proof signal or with broad tool access, else undefined.
 */
export function highStakesCap(record: Pick<Scorable, 'signals' | 'flags'>, rubric: Rubric): number | undefined {
  if (!('highStakes' in rubric) || rubric.highStakes === undefined) return undefined;
  const { flag, maxTotal, proof, broadAccess } = rubric.highStakes;
  if (!record.flags.includes(flag)) return undefined;
  const proven = record.signals[proof] === true && !broadAccess.some((broad) => record.flags.includes(broad));
  return proven ? undefined : maxTotal;
}

const answerShares = { yes: 1, partly: 0.5, no: 0 } as const;

/**
 * The points of the rubric's model-judged criteria, from an audit of the rubric's model that answers each; the collector
 * takes only an audit of the same judged criteria, which a later rubric version may keep.
 */
function judgedPart({ audit }: Scorable, rubric: Rubric): Pick<Score, 'judged'> {
  if (!('judged' in rubric) || audit === undefined) return {};
  const { model, criteria } = rubric.judged;
  if (audit.model !== model) return {};
  const parts = criteria.map(({ id, max }) => {
    const answer = audit.answers[id];
    if (answer === undefined) throw new Error(`The audit has no answer to criterion ${id}`);
    return { criterion: id, points: hundredths(max * answerShares[answer.answer]), max };
  });
  return { judged: { model, total: hundredths(parts.reduce((sum, { points }) => sum + points, 0)), parts } };
}

/**
 * Scores a record with a rubric of its kind. `now` is the run date as `YYYY-MM-DD`; the score depends on it only through
 * the push-age and item-age steps, so a later date changes the score only when the age crosses a step.
 */
export function score(record: Scorable, rubric: Rubric, now: string): Score {
  if (record.kind !== rubric.kind) throw new Error(`A ${rubric.kind} rubric cannot score a ${record.kind} record`);
  const time = Date.parse(`${now}T00:00:00Z`);
  if (Number.isNaN(time)) throw new RangeError(`Not a run date: ${now}`);
  const parts = rubric.signals.map((signal) => part({ record, rubric, signal, now: time }));
  return {
    rubric: { kind: rubric.kind, version: rubric.version },
    total: Math.min(
      hundredths(parts.reduce((sum, { points }) => sum + points, 0)),
      highStakesCap(record, rubric) ?? Number.POSITIVE_INFINITY,
    ),
    parts,
    ...judgedPart(record, rubric),
  };
}
