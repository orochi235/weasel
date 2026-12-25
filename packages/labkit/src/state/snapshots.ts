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
    state: reg?.serialize ? reg.serialize(trial.state) : structuredClone(trial.state),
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
  const state = reg?.deserialize
    ? reg.deserialize(snapshot.state, snapshot.config)
    : snapshot.state;
  // A loaded trial starts a fresh undo history, as a reset or cloned one does.
  const loaded: TrialRecord = { ...withoutUndo(trial), state, config: snapshot.config };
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
