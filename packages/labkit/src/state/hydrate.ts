import { isPlainObject } from '@weasel-js/registry';
import { cloneEqualNow } from '@weasel-js/storage';
import { ownAt } from '../config/path';
import { deserializeTrials } from './helpers';
import {
  type ConfigHydration,
  filledConfig,
  hydratedSettings,
  migratedConfig,
  migratedSettings,
  movedAutoPaths,
  type StoredSettings,
} from './hydrateSettings';
import { type SavedTrialUndo, savedTrialHistory, withEditSettings } from './savedUndo';
import type {
  InstrumentSerializers,
  SavedSnapshot,
  SerializedTrial,
  TrialRecord,
  UnreadableRecord,
} from './types';

/** `trial` without a tool its instrument no longer declares, so its slot falls back to the definition's
 *  `initial`; `trial` itself otherwise. */
function withDeclaredTool<T extends { instrumentName: string; activeToolId?: string | null }>(
  trial: T,
  hydration: ConfigHydration,
): T {
  const id = trial.activeToolId;
  const tools = hydration.toolIds && ownAt(hydration.toolIds, trial.instrumentName);
  if (id == null || !tools || tools.includes(id)) return trial;
  const { activeToolId: _dropped, ...rest } = trial;
  return rest as T;
}

/**
 * `{ undo }` for a stored trial whose saved history holds configs, each brought up to date as the trial's
 * own is, so an undo never writes back a config of the old schema; nothing where there is none. A history
 * whose configs cannot be brought up to date is left out, with a warning, and the trial opens with nothing
 * to undo.
 */
function hydratedUndo(
  hydration: ConfigHydration,
  stored: { id: string; instrumentName: string; undo?: SavedTrialUndo },
): { undo?: SavedTrialUndo } {
  const { undo } = stored;
  if (!undo?.trial) return {};
  try {
    const trial = withEditSettings(undo.trial, (settings) => {
      const { config, auto } = hydratedSettings(hydration, stored.instrumentName, settings);
      return { config, auto };
    });
    return { undo: { ...undo, trial } };
  } catch (error) {
    console.warn(
      `[labkit] trial "${stored.id}" (${stored.instrumentName}): its saved undo could not be brought up to date; leaving it out`,
      error,
    );
    const { trial: _dropped, ...rest } = undo;
    return { undo: rest };
  }
}

/** `trial` with `held`'s saved history brought up to date as {@link hydratedUndo} does; `trial` itself where
 *  that changes nothing, so an unchanged trial keeps its object and its record is not rewritten. */
function withRehydratedUndo(
  trial: TrialRecord,
  held: TrialRecord,
  hydration: ConfigHydration,
): TrialRecord {
  const { undo } = hydratedUndo(hydration, held);
  return undo === undefined || cloneEqualNow(undo, held.undo) ? trial : { ...trial, undo };
}

/** `trial` with the config Reset opens it on moved as its own config is. Moved only: a default filled in would read
 *  as a setting the trial was opened on. A seed the migration throws on is kept as stored, with a warning. `trial`
 *  itself where that changes nothing. */
function withMovedSeed<
  T extends {
    id: string;
    instrumentName: string;
    configSeed?: unknown;
    autoSeed?: readonly string[];
  },
>(trial: T, hydration: ConfigHydration): T {
  const { instrumentName } = trial;
  if (trial.configSeed === undefined && trial.autoSeed === undefined) return trial;
  try {
    const configSeed =
      trial.configSeed === undefined
        ? undefined
        : migratedConfig(hydration, instrumentName, trial.configSeed);
    const autoSeed = trial.autoSeed && movedAutoPaths(hydration, instrumentName, trial.autoSeed);
    if (cloneEqualNow(configSeed, trial.configSeed) && cloneEqualNow(autoSeed, trial.autoSeed))
      return trial;
    return {
      ...trial,
      ...(configSeed === undefined && trial.configSeed === undefined ? {} : { configSeed }),
      ...(autoSeed === undefined ? {} : { autoSeed }),
    };
  } catch (error) {
    console.warn(
      `[labkit] trial "${trial.id}" (${trial.instrumentName}): the config Reset opens it on could not be brought up to date; keeping it as stored`,
      error,
    );
    return trial;
  }
}

/** `entries` without those that are not records with an id, which cannot be named or reported,
 *  warning of each. */
export function storedEntries<T>(what: string, entries: readonly T[]): T[] {
  return entries.filter((e) => {
    if (isPlainObject(e) && typeof e.id === 'string') return true;
    console.warn(`[labkit] a stored ${what} is not a record with an id; leaving it out`, e);
    return false;
  });
}

/** Rebuild stored trials: migrate each config and its seed, fill the config's gaps from its
 *  instrument's defaults and repair its values against its schema, drop a tool the instrument no longer declares,
 *  then run the deserializer against the result. A
 *  trial either step throws on is left out, with a warning, and reported to
 *  `onUnreadable`. */
export function hydrateTrials(
  trials: SerializedTrial[],
  serializers: InstrumentSerializers,
  hydration: ConfigHydration = {},
  onUnreadable?: OnUnreadable,
): TrialRecord[] {
  return storedEntries('trial', trials).flatMap((t) =>
    hydrated(
      'trial',
      t,
      () =>
        deserializeTrials(
          [
            {
              ...withDeclaredTool(withMovedSeed(t, hydration), hydration),
              ...hydratedSettings(hydration, t.instrumentName, t),
              ...hydratedUndo(hydration, t),
            },
          ],
          serializers,
        ),
      onUnreadable && ((reason) => onUnreadable(unreadable('trial', t, t.title, reason))),
    ),
  );
}

/** Bring each stored snapshot's config up to date the way `hydrateTrials` does a trial's. */
export function hydrateSnapshots(
  saves: SavedSnapshot[],
  hydration: ConfigHydration = {},
  onUnreadable?: OnUnreadable,
): SavedSnapshot[] {
  return storedEntries('snapshot', saves).flatMap((sn) =>
    hydrated(
      'snapshot',
      sn,
      () => [{ ...sn, ...hydratedSettings(hydration, sn.instrumentName, sn) }],
      onUnreadable && ((reason) => onUnreadable(unreadable('snapshot', sn, sn.name, reason))),
    ),
  );
}

/** Told of each stored trial or snapshot a hydration leaves out. */
export type OnUnreadable = (record: UnreadableRecord) => void;

function unreadable(
  kind: UnreadableRecord['kind'],
  stored: { id: string; instrumentName: string },
  label: unknown,
  reason: string,
): UnreadableRecord {
  const { id, instrumentName } = stored;
  return { kind, id, instrumentName, ...(typeof label === 'string' ? { label } : {}), reason };
}

/** `held` without the entry for one record: it loaded, was deleted, or is about to be listed again. */
export function withoutUnreadable(
  held: UnreadableRecord[],
  kind: UnreadableRecord['kind'],
  id: string,
): UnreadableRecord[] {
  return held.some((u) => u.kind === kind && u.id === id)
    ? held.filter((u) => u.kind !== kind || u.id !== id)
    : held;
}

/**
 * A held trial or snapshot with its config brought up to date for an instrument set after it was
 * loaded. One whose stored config the migration throws on comes back as it is: left out of the
 * state, its record would be deleted. A throwing default config is the instrument's fault for
 * every trial, and is thrown.
 */
export function rehydrated<T extends StoredSettings & { id: string; instrumentName: string }>(
  what: string,
  held: T,
  hydration: ConfigHydration,
  onFailed?: () => void,
): T {
  const moved = broughtUpToDate(what, held, hydration);
  if (!moved) onFailed?.();
  return moved ?? held;
}

/** {@link rehydrated}, or null where the migration throws. */
function broughtUpToDate<T extends StoredSettings & { id: string; instrumentName: string }>(
  what: string,
  held: T,
  hydration: ConfigHydration,
): T | null {
  const [moved] = hydrated(what, held, () => [
    migratedSettings(hydration, held.instrumentName, held),
  ]);
  if (!moved) return null;
  const config = filledConfig(hydration, held.instrumentName, moved.config);
  // A new object for an unchanged config would rewrite the record.
  return cloneEqualNow(config, held.config) && cloneEqualNow(moved.auto, held.auto)
    ? held
    : { ...held, ...moved, config };
}

/**
 * A held trial carried across to an instrument set after it was loaded, as a reload under it would read it:
 * its config brought up to date as {@link rehydrated} does, and its state put through the old instrument's
 * `serialize` (none: as it is) and then the new one's `deserialize` against that config, and a tool the new one
 * no longer declares dropped. One whose config will not migrate, or whose state the new instrument cannot decode,
 * comes back as it was but for its tool.
 */
export function rehydratedTrial(
  held: TrialRecord,
  before: InstrumentSerializers,
  after: ConfigHydration & { serializers: InstrumentSerializers },
  onFailed?: () => void,
): TrialRecord {
  return withDeclaredTool(carriedTrial(held, before, after, onFailed), after);
}

function carriedTrial(
  held: TrialRecord,
  before: InstrumentSerializers,
  after: ConfigHydration & { serializers: InstrumentSerializers },
  onFailed: (() => void) | undefined,
): TrialRecord {
  const current = broughtUpToDate('trial', held, after);
  if (!current) {
    onFailed?.();
    return held;
  }
  const configured = withMovedSeed(withRehydratedUndo(current, held, after), after);
  const was = ownAt(before, held.instrumentName);
  const now = ownAt(after.serializers, held.instrumentName);
  const codecChanged = was?.serialize !== now?.serialize || was?.deserialize !== now?.deserialize;
  if (!was?.serialize && !now?.deserialize)
    return carryLiveHistory(held, configured, after, codecChanged);
  const [moved] = hydrated(
    'trial',
    held,
    () => {
      const data = was?.serialize ? was.serialize(held.state) : held.state;
      const state = now?.deserialize ? now.deserialize(data, configured.config) : data;
      return [{ ...configured, state }];
    },
    onFailed,
  );
  return moved ? carryLiveHistory(held, moved, after, codecChanged) : held;
}

function carryLiveHistory(
  held: TrialRecord,
  moved: TrialRecord,
  hydration: ConfigHydration,
  codecChanged: boolean,
): TrialRecord {
  if (!held.history) return moved;
  try {
    const trial = savedTrialHistory(held.history);
    if (!trial) return moved;
    const { undo } = hydratedUndo(hydration, { ...held, undo: { ...held.undo, trial } });
    if (!codecChanged && cloneEqualNow(undo?.trial, trial)) return moved;
    const { history: _history, ...record } = moved;
    return { ...record, ...(undo ? { undo } : {}) };
  } catch (error) {
    console.warn(
      `[labkit] trial "${held.id}": its live undo could not be carried forward; leaving it out`,
      error,
    );
    const { history: _history, undo: _undo, ...record } = moved;
    return record;
  }
}

function hydrated<T>(
  what: string,
  stored: { id: string; instrumentName: string },
  build: () => T[],
  onFailed?: (reason: string) => void,
): T[] {
  try {
    return build();
  } catch (error) {
    console.warn(
      `[labkit] ${what} "${stored.id}" (${stored.instrumentName}) failed to load; leaving its record alone`,
      error,
    );
    onFailed?.(error instanceof Error ? error.message : String(error));
    return [];
  }
}
