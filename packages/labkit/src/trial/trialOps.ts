import type { PrefGroup } from '@weasel-js/prefs';
import { withoutMarkHistory } from '../annotations/records/history';
import { askedBy } from '../config/asker';
import { isAuto } from '../config/auto';
import { resolveAutoConfig, startAutoPathsOf } from '../config/autoConfig';
import { copyTree, fillConfigDefaults, isRecord, schemaNodeAt, setOwn } from '../config/path';
import { defaultConfigOf } from '../instrument/defineInstrument';
import { unruledConfigSchema } from '../instrument/serializers';
import type { Instrument, InstrumentList } from '../instrument/types';
import { cloneTrialState } from '../state/cloneTrialState';
import { newId } from '../state/helpers';
import type { TrialRecord } from '../state/types';
import { homeView } from './homeView';

function findInstrument(instruments: InstrumentList, name: string): Instrument {
  const found = instruments.find((i) => i.name === name);
  if (!found) {
    throw new Error(`[labkit] Unknown instrument: "${name}"`);
  }
  return found;
}

/** What a trial opens on beyond its instrument's own defaults. */
export interface AddTrialOptions<TC = Record<string, unknown>> {
  /** Overlaid on the instrument's default config before `initialState` reads it, so a trial
   *  opened on a subject is running that subject from its first frame. Keys
   *  whose value is `undefined` are left to the default. */
  config?: Partial<TC>;
}

function walkSeed(
  seed: Record<string, unknown> | undefined,
  schema: PrefGroup | undefined,
  at = '',
): { config: Record<string, unknown>; pinned: string[]; auto: string[] } {
  const config: Record<string, unknown> = {};
  const pinned: string[] = [];
  const auto: string[] = [];
  for (const [key, value] of Object.entries(seed ?? {})) {
    if (value === undefined) continue;
    const path = at === '' ? key : `${at}.${key}`;
    const node = schema && schemaNodeAt(schema, path);
    if (isAuto(value)) {
      auto.push(path);
    } else if (isRecord(value) && (!node || 'children' in node)) {
      const inner = walkSeed(value, schema, path);
      if (inner.pinned.length > 0) setOwn(config, key, inner.config);
      pinned.push(...inner.pinned);
      auto.push(...inner.auto);
    } else {
      setOwn(config, key, value);
      pinned.push(path);
    }
  }
  return { config, pinned, auto };
}

function openingConfig(
  instrument: Instrument,
  seed: Record<string, unknown> | undefined,
  autoSeed: readonly string[] = [],
) {
  const schema = unruledConfigSchema(instrument);
  const seeded = walkSeed(seed, schema?.group);
  const defaults = defaultConfigOf(instrument);
  const config = seeded.pinned.length
    ? fillConfigDefaults(seeded.config, defaults, schema?.group)
    : defaults;
  const pinned = (path: string) =>
    seeded.pinned.some((s) => s === path || s.startsWith(`${path}.`));
  const defaultAuto = schema ? startAutoPathsOf(schema).filter((path) => !pinned(path)) : [];
  return { config, autoPaths: [...new Set([...defaultAuto, ...seeded.auto, ...autoSeed])], seeded };
}

/** The state a trial opens on: `initialState` handed its config as the instrument reads it, auto paths resolved,
 *  so the state agrees with the config its first render reads. */
function openingState(
  trialId: string,
  instrument: Instrument,
  config: unknown,
  autoPaths: readonly string[],
): unknown {
  const schema = unruledConfigSchema(instrument);
  const resolved =
    schema && autoPaths.length > 0
      ? resolveAutoConfig(askedBy(schema, trialId), config, new Set(autoPaths))
      : config;
  return instrument.initialState(resolved);
}

/** Append a new trial running `instrumentName`, at that instrument's default
 *  config — with `options.config` written over it — and the initial state
 *  that config produces. */
export function addTrial(
  trials: TrialRecord[],
  instruments: InstrumentList,
  instrumentName: string,
  options: AddTrialOptions = {},
): TrialRecord[] {
  const instrument = findInstrument(instruments, instrumentName);
  const { config, autoPaths, seeded } = openingConfig(instrument, options.config);
  const id = newId();
  const state = openingState(id, instrument, config, autoPaths);
  const record: TrialRecord = {
    id,
    instrumentName,
    config,
    state,
    view: homeView(instrument, null),
  };
  if (options.config) record.configSeed = seeded.config;
  if (seeded.auto.length > 0) record.autoSeed = seeded.auto;
  if (autoPaths.length > 0) record.auto = autoPaths;
  return [...trials, record];
}

/** `record` with an empty undo history: neither its own steps nor its marks' are kept. */
export function withoutUndo(record: TrialRecord): TrialRecord {
  const { history: _history, undo: _undo, annotations, ...rest } = record;
  return annotations === undefined
    ? rest
    : { ...rest, annotations: withoutMarkHistory(annotations) };
}

/** Insert a deep copy of a trial directly after it. The copy starts with
 *  an empty undo history — the original's is not shared. Its state is copied
 *  through its instrument's `serialize` and `deserialize`, found in
 *  `instruments`, where it has them. */
export function cloneTrial(
  trials: TrialRecord[],
  id: string,
  instruments: InstrumentList = [],
): TrialRecord[] {
  const sourceIdx = trials.findIndex((w) => w.id === id);
  const source = trials[sourceIdx];
  if (!source) return trials;
  const instrument = instruments.find((i) => i.name === source.instrumentName);
  const clone: TrialRecord = {
    ...copyTree(withoutUndo(source)),
    id: newId(),
    config: structuredClone(source.config),
    ...(source.configSeed === undefined ? {} : { configSeed: structuredClone(source.configSeed) }),
    state: cloneTrialState(instrument, source.state, source.config),
    view: structuredClone(source.view),
  };
  return [...trials.slice(0, sourceIdx + 1), clone, ...trials.slice(sourceIdx + 1)];
}

/** Remove a trial, unless it is the last one — a lab always has at least
 *  one. */
export function closeTrial(trials: TrialRecord[], id: string): TrialRecord[] {
  if (trials.length <= 1) return trials;
  const next = trials.filter((w) => w.id !== id);
  return next.length === trials.length ? trials : next;
}

/** Return a trial to what it opened on — its instrument's defaults under the
 *  seed `addTrial` was given — keeping its id and its place in the list,
 *  starting its undo afresh, and dropping where its clock stood. */
export function resetTrial(
  trials: TrialRecord[],
  id: string,
  instruments: InstrumentList,
): TrialRecord[] {
  const idx = trials.findIndex((w) => w.id === id);
  const current = trials[idx];
  if (!current) return trials;
  const instrument = findInstrument(instruments, current.instrumentName);
  const { config, autoPaths } = openingConfig(
    instrument,
    current.configSeed as Record<string, unknown> | undefined,
    current.autoSeed,
  );
  const state = openingState(id, instrument, config, autoPaths);
  const { auto: _unpinnedNow, clock: _stood, ...kept } = withoutUndo(current);
  const reset: TrialRecord = {
    ...kept,
    config,
    state,
    view: homeView(instrument, null),
  };
  if (autoPaths.length > 0) reset.auto = autoPaths;
  return [...trials.slice(0, idx), reset, ...trials.slice(idx + 1)];
}

/** Put a fresh trial running `instrumentName` where trial `id` is. It gets a
 *  new id, since the history, snapshots and marks keyed by the old one belong
 *  to what that trial was running, but keeps the width its sidebar was
 *  dragged to and the color mode it was set to. */
export function swapTrial(
  trials: TrialRecord[],
  instruments: InstrumentList,
  id: string,
  instrumentName: string,
  options: AddTrialOptions = {},
): TrialRecord[] {
  const idx = trials.findIndex((w) => w.id === id);
  const current = trials[idx];
  if (!current) return trials;
  const [record] = addTrial([], instruments, instrumentName, options) as [TrialRecord];
  if (current.sidebarWidth !== undefined) record.sidebarWidth = current.sidebarWidth;
  if (current.colorMode !== undefined) record.colorMode = current.colorMode;
  return [...trials.slice(0, idx), record, ...trials.slice(idx + 1)];
}

/**
 * Reorder to match `ids`. Ids the list doesn't mention keep their relative
 * order at the end, ids it names that no longer exist are dropped — a
 * reorder that raced a close should not resurrect the closed trial — and an
 * id named twice takes its first place.
 */
export function reorderTrials(trials: TrialRecord[], ids: readonly string[]): TrialRecord[] {
  const byId = new Map(trials.map((w) => [w.id, w]));
  const named = [...new Set(ids)]
    .map((id) => byId.get(id))
    .filter((w): w is TrialRecord => w !== undefined);
  const seen = new Set(named.map((w) => w.id));
  const rest = trials.filter((w) => !seen.has(w.id));
  return [...named, ...rest];
}
