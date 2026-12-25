import { ownAt } from '../config/path';
import { withoutUndo } from '../trial/trialOps';
import { newId } from './helpers';
import type { InstrumentHooks, SavedSnapshot, TrialRecord } from './types';

/** A snapshot of `trial` named `name`, saved after every one in `saved`. */
export function snapshotOf(
  trial: TrialRecord,
  name: string,
  hooks: InstrumentHooks,
  saved: readonly SavedSnapshot[],
): SavedSnapshot {
  const reg = ownAt(hooks.serializers, trial.instrumentName);
  const lastAt = saved.reduce((m, sn) => Math.max(m, sn.savedAt), 0);
  return {
    id: newId(),
    name,
    trialId: trial.id,
    instrumentName: trial.instrumentName,
    config: structuredClone(trial.config),
    // A serializer may hand back data the live state still owns, so the saved form is always a copy of its own.
    state: structuredClone(reg?.serialize ? reg.serialize(trial.state) : trial.state),
    auto: [...(trial.auto ?? [])],
    ...(trial.clock ? { clock: { ...trial.clock } } : {}),
    savedAt: Math.max(Date.now(), lastAt + 1),
  };
}

/** `trial` with `snapshot` loaded over it. */
export function loadedFrom(
  trial: TrialRecord,
  snapshot: SavedSnapshot,
  hooks: InstrumentHooks,
): TrialRecord {
  const reg = ownAt(hooks.serializers, snapshot.instrumentName);
  // The trial edits what it loads in place, and a deserializer may return what it was given, so it
  // works on copies: the snapshot stays as it was saved, to be loaded again.
  const saved = structuredClone(snapshot.state);
  const config = structuredClone(snapshot.config);
  const state = reg?.deserialize ? reg.deserialize(saved, config) : saved;
  // A loaded trial starts a fresh undo history, as a reset or cloned one does.
  const loaded: TrialRecord = { ...withoutUndo(trial), state, config };
  // The clock is the snapshot's exactly, none included; it comes back paused where it stood.
  delete loaded.clock;
  if (snapshot.clock) {
    const { ramp: _ramp, ...at } = snapshot.clock;
    loaded.clock = { ...at, rate: 0 };
  }
  if (snapshot.auto === undefined) return loaded;
  delete loaded.auto;
  if (snapshot.auto.length > 0) loaded.auto = [...snapshot.auto];
  return loaded;
}
