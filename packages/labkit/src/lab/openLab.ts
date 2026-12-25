import { stableStringify } from '@weasel-js/core';
import {
  createRecordCache,
  noneAdapter,
  type RecordCache,
  type StorageAdapter,
} from '@weasel-js/storage';
import type { InstrumentList } from '../instrument/types';
import { valueRecord } from '../state/labRecords';
import { defaultStorage } from '../state/labStorage';
import { type OpenedLabStore, openLab as openLabRecords } from '../state/openLabStore';
import { createLabStore, type LabStore } from '../state/store';
import type { LabMode } from '../state/types';
import { addTrial as addTrialOp } from '../trial/trialOps';

export interface OpenedLab extends OpenedLabStore {
  marks: ReadonlyMap<string, unknown>;
}

/** What opening a lab reads from `<Lab>`'s props. */
export interface OpenLabOptions {
  instruments: InstrumentList;
  opening: readonly string[];
  mode?: LabMode | undefined;
}

/** The trial a presented lab opens on. `config` is overlaid on the
 *  instrument's defaults the way `addTrial`'s is, so Reset returns to it;
 *  `state` and `view` replace what that config would give. */
export interface PresentationSeed<TC = Record<string, unknown>, TS = unknown, TV = unknown> {
  /** Default: the first of the lab's `opening`. */
  instrument?: string;
  config?: Partial<TC>;
  state?: TS;
  view?: TV;
}

const PRESENT_SUFFIX = ':present';

/** Where a lab stored under `storageKey` keeps its presentation, apart from
 *  the full lab: an embed shares its origin's storage with the lab it shows. */
export function presentStorageKey(storageKey: string): string {
  return `${storageKey}${PRESENT_SUFFIX}`;
}

/** Throws a `RangeError` for a `storageKey` ending in the suffix its presentation is kept under, whose records
 *  another lab's presentation would replace. */
export function checkStorageKey(storageKey: string | undefined): void {
  if (storageKey?.endsWith(PRESENT_SUFFIX)) {
    throw new RangeError(
      `[labkit] <Lab storageKey="${storageKey}">: a storageKey may not end in '${PRESENT_SUFFIX}', which is reserved for a lab's presentation`,
    );
  }
}

const SEED_RECORD = valueRecord(null, 'lk-present-seed');

/** The trial a presented lab opened on its seed, and that seed as stored. */
interface Seeded {
  fingerprint: string;
  /** The trial opened, or null where the seed opens none. */
  trialId: string | null;
}

/** Open a presented lab's one trial on `seed`, unless the store already holds
 *  a trial opened on this same seed — a returning visitor keeps theirs until
 *  the seed itself changes. With `read` false, the records are not read yet: the
 *  trial opened is provisional, and its seed is not stored until
 *  {@link settleSeed} has seen what the records hold. */
function seedPresentedTrial(
  store: LabStore,
  records: RecordCache,
  { instruments, opening }: OpenLabOptions,
  seed: PresentationSeed,
  read = true,
): Seeded | null {
  const instrument = seed.instrument ?? opening[0];
  const fingerprint = seedFingerprint(instrument === undefined ? seed : { ...seed, instrument });
  const trials = store.getState().trials;
  if (instruments.length === 0) return null;
  if (trials.length > 0 && records.get(SEED_RECORD) === fingerprint) return null;
  // An empty `opening` and a seed naming no instrument open nothing, as an unpresented lab's empty `opening` does.
  let trialId: string | null = null;
  if (instrument === undefined) store.setState({ trials: [] });
  else {
    const record = addTrialOp([], instruments, instrument, { config: seed.config })[0];
    if (!record) return null;
    store.setState({ trials: [] });
    store.getState().addTrial({
      ...record,
      ...('state' in seed ? { state: seed.state } : {}),
      ...('view' in seed ? { view: seed.view } : {}),
    });
    trialId = record.id;
  }
  // A write queued before the first read lands would replace the stored seed unread.
  if (read) records.set(SEED_RECORD, fingerprint);
  return { fingerprint, trialId };
}

/** Once records read late are merged in, apply the seed's rule to them: a store opened on this same seed keeps its
 *  trial and drops the provisional one; any other keeps only the trial opened on this seed, and stores the seed. */
function settleSeed(store: LabStore, records: RecordCache, { fingerprint, trialId }: Seeded): void {
  // Closed, or the late read could not be merged.
  if (!records.writable) return;
  const trials = store.getState().trials;
  const stored = trials.filter((t) => t.id !== trialId);
  if (stored.length > 0 && records.get(SEED_RECORD) === fingerprint) {
    store.setState({ trials: stored });
    return;
  }
  if (stored.length > 0) store.setState({ trials: trials.filter((t) => t.id === trialId) });
  records.set(SEED_RECORD, fingerprint);
}

/** `seed` as stored to tell it apart from another. A `state` or `view` given as `undefined` overrides what the
 *  config would give, as one left out does not, so the two must not read the same. */
function seedFingerprint(seed: PresentationSeed): string {
  const unset = (['state', 'view'] as const).filter(
    (k) => Object.hasOwn(seed, k) && seed[k] === undefined,
  );
  return stableStringify(unset.length > 0 ? { ...seed, unset } : seed);
}

function seedDefaultTrials(store: LabStore, { instruments, opening }: OpenLabOptions): void {
  if (instruments.length === 0 || store.getState().trials.length > 0) return;
  let trials: ReturnType<typeof addTrialOp> = [];
  for (const name of opening) trials = addTrialOp(trials, instruments, name);
  for (const record of trials) store.getState().addTrial(record);
}

/** A lab with nothing to load renders at once. Its records hold
 *  `usePersistedState` values for the session and write nothing. With a
 *  `seed`, the lab is presented and opens on it. */
export function openUnstoredLab(options: OpenLabOptions, seed?: PresentationSeed): OpenedLab {
  const { instruments, mode } = options;
  const store = createLabStore({ initialMode: mode ?? 'auto', instruments });
  const records = createRecordCache({ storage: noneAdapter, prefix: '', writable: false });
  if (seed) seedPresentedTrial(store, records, options, seed);
  else seedDefaultTrials(store, options);
  return { store, records, close: () => records.close(), marks: new Map() };
}

export async function openStoredLab(
  options: OpenLabOptions,
  storageKey: string,
  storage: StorageAdapter | undefined,
  seed?: PresentationSeed,
): Promise<OpenedLab> {
  const { instruments, mode } = options;
  const adapter = storage ?? (await defaultStorage());
  // The store reads the instruments' serializers and defaults while it is being
  // built, so they go in with it rather than being pushed onto it afterwards.
  // A lab still open on this key, one a remount replaces in the same commit, shares its records with this one, which
  // so reads its last edits; one still closing is read only once its writes have landed (`holdRecords`).
  const { readAtOpen, whenRead, ...opened } = await openLabRecords({
    storageKey,
    storage: adapter,
    initialMode: mode ?? 'auto',
    instruments,
  });
  try {
    if (!seed) seedDefaultTrials(opened.store, options);
    else {
      const seeded = seedPresentedTrial(opened.store, opened.records, options, seed, readAtOpen);
      if (seeded && !readAtOpen)
        void whenRead().then(() => settleSeed(opened.store, opened.records, seeded));
    }
  } catch (error) {
    // Nobody is handed the close of a lab whose open failed.
    await opened.close();
    throw error;
  }
  const marks = new Map<string, unknown>();
  await Promise.all(
    opened.store.getState().trials.map(async (trial) => {
      const kept = instruments.find((i) => i.name === trial.instrumentName)?.annotations?.storage;
      if (!kept) return;
      try {
        marks.set(trial.id, await kept.load());
      } catch (error) {
        console.warn(`[labkit] could not load the marks of trial "${trial.id}"`, error);
        marks.set(trial.id, null);
      }
    }),
  );
  return { ...opened, marks };
}
